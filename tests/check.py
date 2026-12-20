"""Executa o validador compartilhado com suporte aos IDs herdados de mobs.json."""
import importlib.util
import sys
from pathlib import Path
from unittest.mock import patch


def main():
    root = Path(__file__).resolve().parents[2]
    source = root / ".agents/skills/bedrock-validation-and-packaging/scripts/check.py"
    spec = importlib.util.spec_from_file_location("bedrock_check", source)
    checker = importlib.util.module_from_spec(spec)
    with patch.object(sys, "dont_write_bytecode", True):
        spec.loader.exec_module(checker)
    read_json = checker.read_json

    def read_models(path):
        doc = read_json(path)
        if path.parts[-2:] != ("models", "mobs.json") or not isinstance(doc, dict):
            return doc
        if doc.get("format_version") != "1.8.0":
            return doc
        # O attachable aponta para a filha, sem o sufixo de herança.
        for key, model in list(doc.items()):
            child, _, parent = key.partition(":")
            if (child.startswith("geometry.") and parent.startswith("geometry.")
                    and isinstance(model, dict)):
                doc.setdefault(child, model)
        return doc

    with patch.object(checker, "read_json", read_models):
        checker.main()


if __name__ == "__main__":
    try:
        main()
    except (ValueError, OSError, KeyError, TypeError, AttributeError) as exc:
        raise SystemExit(f"ERRO: {exc}")
