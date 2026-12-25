#!/usr/bin/env python3
"""
Integral Academy — Local Apache-2.0 Sinhala Neural Machine Translation Worker (MADLAD-400-3B-MT INT8 via CTranslate2).
Runs strictly locally on CPU INT8 (zero GPU VRAM conflict with Ollama Qwen3 4B on RTX 4050, $0.00 paid API cost).
Communicates with the Node.js LMS backend over newline-delimited JSON on stdin/stdout.
"""

import json
import os
import re
import sys
import time

# Force UTF-8 I/O on Windows so Sinhala Unicode is never corrupted
if hasattr(sys.stdin, "reconfigure"):
    sys.stdin.reconfigure(encoding="utf-8")
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

_TRANSLATOR = None
_SP = None
_MODEL_DIR = None


def resolve_model_dir():
    env_dir = os.environ.get("IA_SINHALA_NMT_DIR", "").strip()
    if env_dir and os.path.isdir(env_dir):
        return env_dir
    local_app = os.environ.get("LOCALAPPDATA") or os.path.expanduser("~")
    candidates = [
        os.path.join(local_app, "IntegralAcademy", "models", "madlad400-3b-mt-ct2-int8"),
        os.path.join(os.path.expanduser("~"), ".cache", "integral-academy", "madlad400-3b-mt-ct2-int8"),
    ]
    for c in candidates:
        if os.path.isfile(os.path.join(c, "model.bin")) and os.path.isfile(os.path.join(c, "spiece.model")):
            return c
    return candidates[0]


def ensure_loaded():
    global _TRANSLATOR, _SP, _MODEL_DIR
    if _TRANSLATOR is not None and _SP is not None:
        return True, None
    model_dir = resolve_model_dir()
    if not (os.path.isfile(os.path.join(model_dir, "model.bin")) and os.path.isfile(os.path.join(model_dir, "spiece.model"))):
        return False, f"MADLAD-400 CT2 model not found at {model_dir}"
    try:
        import ctranslate2
        import sentencepiece as spm

        intra = max(2, min(8, (os.cpu_count() or 8) // 2))
        _SP = spm.SentencePieceProcessor(model_file=os.path.join(model_dir, "spiece.model"))
        _TRANSLATOR = ctranslate2.Translator(
            model_dir,
            device="cpu",
            compute_type="int8",
            inter_threads=2,
            intra_threads=intra,
        )
        _MODEL_DIR = model_dir
        return True, None
    except Exception as exc:
        return False, f"Failed to initialize CTranslate2 MADLAD-400: {exc}"


def unload_model():
    global _TRANSLATOR, _SP
    _TRANSLATOR = None
    _SP = None


def translate_batch_lines(lines, target_code="si", beam_size=2, max_len=320):
    ok, err = ensure_loaded()
    if not ok:
        return {"ok": False, "error": err}

    t0 = time.time()
    prefix = f"<2{target_code}>"
    tokenized = []
    indices = []

    for idx, line in enumerate(lines):
        s = str(line or "").strip()
        if not s:
            continue
        # MADLAD-400 requires SentencePiece to encode "<2si> <text>" together so the leading '▁' precedes the language token!
        pieces = _SP.encode(f"{prefix} {s}", out_type=str) + ["</s>"]
        tokenized.append(pieces)
        indices.append(idx)

    out = [""] * len(lines)
    if tokenized:
        results = _TRANSLATOR.translate_batch(
            tokenized,
            beam_size=max(1, min(4, int(beam_size))),
            max_decoding_length=max(64, min(512, int(max_len))),
            batch_type="examples",
            max_batch_size=8,
        )
        for idx, res in zip(indices, results):
            hyp = res.hypotheses[0] if res.hypotheses else []
            # Remove special end/pad tokens cleanly
            clean_tokens = [tok for tok in hyp if tok not in ("</s>", "<pad>", "<unk>")]
            decoded = _SP.decode(clean_tokens).strip()
            out[idx] = decoded

    return {
        "ok": True,
        "translations": out,
        "latency_ms": int((time.time() - t0) * 1000),
        "model": "madlad400-3b-mt-ct2-int8",
        "model_dir": _MODEL_DIR,
    }


def main():
    for raw in sys.stdin:
        raw = raw.strip()
        if not raw:
            continue
        try:
            req = json.loads(raw)
        except Exception as exc:
            sys.stdout.write(json.dumps({"ok": False, "error": f"Invalid JSON: {exc}"}) + "\n")
            sys.stdout.flush()
            continue

        req_id = req.get("id")
        op = req.get("op", "translate")
        try:
            if op == "ping":
                mdir = resolve_model_dir()
                exists = os.path.isfile(os.path.join(mdir, "model.bin")) and os.path.isfile(os.path.join(mdir, "spiece.model"))
                resp = {
                    "ok": True,
                    "available": exists,
                    "loaded": _TRANSLATOR is not None,
                    "model": "madlad400-3b-mt-ct2-int8",
                    "model_dir": mdir,
                }
            elif op == "unload":
                unload_model()
                resp = {"ok": True, "unloaded": True}
            elif op == "translate":
                lines = req.get("lines") or []
                target = str(req.get("target") or "si").strip().lower()
                beam = int(req.get("beam_size") or 2)
                max_len = int(req.get("max_len") or 320)
                resp = translate_batch_lines(lines, target_code=target, beam_size=beam, max_len=max_len)
            else:
                resp = {"ok": False, "error": f"Unknown op: {op}"}
        except Exception as exc:
            resp = {"ok": False, "error": str(exc)}

        if req_id is not None:
            resp["id"] = req_id
        sys.stdout.write(json.dumps(resp, ensure_ascii=False) + "\n")
        sys.stdout.flush()


if __name__ == "__main__":
    main()
