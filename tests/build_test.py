"""Valida a versão atual e substitui teste.mcaddon somente após conferir o ZIP."""
import json
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parents[1]
PACKS = {"BP": ROOT / "EB_behavior_pack", "RP": ROOT / "EB_resource_pack"}
BASE = ROOT.parent / "material - minecraft base/bedrock-samples-main/resource_pack"
OUTPUT = ROOT / "teste.mcaddon"


def run(*args):
    subprocess.run(args, cwd=ROOT, check=True)


def check_release(archive, version, output):
    """Permite repetir um build idêntico, mas não reutilizar versão com outros arquivos."""
    label = ".".join(map(str, version))
    changelog = (ROOT / "CHANGELOG.md").read_text(encoding="utf-8")
    latest = next(line for line in changelog.splitlines() if line.startswith("## "))
    if latest.split()[1] != label:
        raise ValueError(f"O changelog diverge dos manifests v{label}")
    if not output.exists():
        return
    with ZipFile(output) as previous:
        for key in PACKS:
            name = f"{key}/manifest.json"
            # Aceita também o ZIP montado com os nomes das pastas do projeto.
            prefix = key if name in previous.namelist() else PACKS[key].name
            old = json.loads(previous.read(f"{prefix}/manifest.json"))["header"]
            if old["uuid"] != json.loads(archive.read(name))["header"]["uuid"]:
                raise ValueError(f"UUID do {key} alterado desde o último teste")
            if version < old["version"]:
                raise ValueError(f"Versão do {key} anterior à do pacote de teste")
            if version == old["version"]:
                old_files = {key + n[len(prefix):]: n for n in previous.namelist()
                             if n.startswith(prefix + "/") and not n.endswith("/")}
                new_files = {n for n in archive.namelist() if n.startswith(key + "/")}
                if old_files.keys() != new_files or any(
                    previous.read(old_files[n]) != archive.read(n) for n in new_files
                ):
                    raise ValueError(f"Conteúdo do {key} mudou sem incremento de versão")


def build():
    run(sys.executable, "tests/check.py", "--bp", PACKS["BP"], "--rp", PACKS["RP"],
        "--vanilla", BASE, "--strict")
    for script in sorted((PACKS["BP"] / "scripts").rglob("*.js")):
        run("node", "--check", script)
    run("node", "--experimental-vm-modules", "--test", "tests/mechanics.test.mjs")

    files = {}
    for label, folder in PACKS.items():
        for path in sorted(folder.rglob("*")):
            rel = path.relative_to(folder)
            if any(s.startswith(".") or s in ("node_modules", "__pycache__") for s in rel.parts):
                continue
            if path.is_file() and path.suffix.lower() != ".md":
                files[f"{label}/{rel.as_posix()}"] = path

    with TemporaryDirectory(dir=ROOT) as directory:
        temp = Path(directory) / OUTPUT.name
        with ZipFile(temp, "x", ZIP_DEFLATED) as archive:
            for name, path in files.items():
                archive.write(path, name)
        with ZipFile(temp) as archive:
            if sorted(archive.namelist()) != sorted(files):
                raise ValueError("Lista de arquivos divergente")
            for name, path in files.items():
                if archive.read(name) != path.read_bytes():
                    raise ValueError(f"Conteúdo divergente em {name}")
            bp, rp = (json.loads(archive.read(f"{key}/manifest.json")) for key in PACKS)
            version = bp["header"]["version"]
            for pack, other in ((bp, rp), (rp, bp)):
                if pack["header"]["version"] != version or not any(
                    dep.get("uuid") == other["header"]["uuid"] and dep.get("version") == version
                    for dep in pack.get("dependencies", [])
                ):
                    raise ValueError("Versão ou dependência recíproca BP/RP divergente")
            output = OUTPUT
            try:
                check_release(archive, version, output)
            except PermissionError as error:
                if error.filename != str(OUTPUT):
                    raise
                output = ROOT / "entregas" / ".".join(map(str, version)) / OUTPUT.name
                print(f"Sem acesso ao pacote anterior. O arquivo {OUTPUT.name} da raiz está desatualizado.")
                check_release(archive, version, output)
                output.parent.mkdir(parents=True, exist_ok=True)
        temp.replace(output)
    print(f"{output.relative_to(ROOT)} {'.'.join(map(str, version))} validado, {len(files)} arquivos")


if __name__ == "__main__":
    build()
