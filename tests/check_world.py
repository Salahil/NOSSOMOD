"""Compara o par de teste às listas ativas e cópias locais de um mundo, sem gravar."""
import argparse
import json
from pathlib import Path
from zipfile import ZipFile


def inspect_world(world, package):
    ok = True
    with ZipFile(package) as archive:
        for label, folder in (("BP", "behavior_packs"), ("RP", "resource_packs")):
            expected = json.loads(archive.read(f"{label}/manifest.json"))["header"]
            uid, version = expected["uuid"], expected["version"]
            listing = world / f"world_{folder}.json"
            rows = json.loads(listing.read_text(encoding="utf-8-sig")) if listing.exists() else []
            active = [row.get("version") for row in rows if row.get("pack_id") == uid]
            local = []
            for path in (world / folder).glob("*/manifest.json"):
                try:
                    raw = path.read_text(encoding="utf-8-sig")
                except (OSError, UnicodeError) as exc:
                    print(f"Falha de leitura em {path.parent.name}: {exc}")
                    ok = False
                    continue
                if uid not in raw:
                    continue
                try:
                    header = json.loads(raw)["header"]
                except (ValueError, KeyError) as exc:
                    print(f"{label} com manifesto ilegível em {path.parent.name}: {exc}")
                    ok = False
                    continue
                if header.get("uuid") == uid:
                    local.append(header.get("version"))
            print(f"{expected['name']} | ativos {active} | cópias no mundo {local}")
            if active != [version] or (local and local != [version]):
                ok = False
    return ok


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("world", type=Path, help="Pasta do mundo de teste")
    args = parser.parse_args()
    if not args.world.is_dir():
        parser.error("Pasta do mundo não encontrada")
    if not inspect_world(args.world, Path(__file__).resolve().parents[1] / "teste.mcaddon"):
        raise SystemExit("Versão ausente, duplicada ou divergente. Confira os packs no Minecraft.")
    print("Listas do mundo compatíveis. Confirme os nomes ativos no jogo.")
