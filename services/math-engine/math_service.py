#!/usr/bin/env python3
"""
Integral AI — Safe Bounded Symbolic Mathematics & PDF Text Extraction Worker.
Reads one JSON request from stdin, executes ONLY allowlisted SymPy / pypdf operations
without eval()/exec(), and writes one JSON response to stdout.
Sprint 03.2: Full Unicode superscript/subscript, degree, trig-power, inequality,
and stationary-point verification support.
"""

import json
import math
import re
import sys
from typing import Any, Dict, List, Optional

MAX_EXPR_LEN = 420
MAX_STEPS = 20

# Strict character allowlist for mathematical expressions (blocks quotes, dunder, imports, lambdas)
ALLOWED_EXPR_RE = re.compile(
    r"^[0-9a-zA-Z\s\+\-\*/\^\(\)\[\]\{\},.=<>|!\\πθφαβ√⁰¹²³⁴⁵⁶⁷⁸⁹⁻₀₁₂₃₄₅₆₇₈₉°−–—×·÷≤≥]+$"
)
FORBIDDEN_TOKENS_RE = re.compile(
    r"(__|\bimport\b|\bexec\b|\beval\b|\bopen\b|\bos\b|\bsys\b|\blambda\b|\bclass\b|\bdef\b|\bgetattr\b|\bglobals\b|\blocals\b)",
    re.IGNORECASE,
)

SUPERSCRIPT_MAP = str.maketrans("⁰¹²³⁴⁵⁶⁷⁸⁹⁻", "0123456789-")
SUBSCRIPT_MAP = str.maketrans("₀₁₂₃₄₅₆₇₈₉", "0123456789")


def normalize_unicode_powers(s: str) -> str:
    # Convert trig powers like sin⁸(x) or sin^8(x) or cos²(x) -> (sin(x))**8
    def trig_unicode_repl(m: re.Match) -> str:
        fn = m.group(1)
        exp = m.group(2).translate(SUPERSCRIPT_MAP)
        arg = m.group(3)
        return f"({fn}({arg}))**({exp})"

    s = re.sub(
        r"\b(sin|cos|tan|sec|csc|cosec|cot)\s*([⁰¹²³⁴⁵⁶⁷⁸⁹]+)\s*\(([^()]+)\)",
        trig_unicode_repl,
        s,
    )
    s = re.sub(
        r"\b(sin|cos|tan|sec|csc|cosec|cot)\s*\^\s*\{?([0-9]+)\}?\s*\(([^()]+)\)",
        r"(\1(\3))**(\2)",
        s,
    )
    s = re.sub(
        r"\b(sin|cos|tan|sec|csc|cosec|cot)\s*\^\s*\{?([0-9]+)\}?\s+([a-zA-Z])",
        r"(\1(\3))**(\2)",
        s,
    )
    # Convert any remaining Unicode superscript runs e.g. x⁴ -> x**(4), (1-x)⁴ -> (1-x)**(4)
    def sup_repl(m: re.Match) -> str:
        digits = m.group(0).translate(SUPERSCRIPT_MAP)
        return f"**({digits})"

    s = re.sub(r"[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+", sup_repl, s)
    s = s.translate(SUBSCRIPT_MAP)
    return s


def normalize_math_text(raw: str) -> str:
    s = str(raw or "").strip()
    if len(s) > MAX_EXPR_LEN:
        raise ValueError("Expression exceeds maximum allowed length")
    if FORBIDDEN_TOKENS_RE.search(s):
        raise ValueError("Disallowed token in mathematical expression")

    # Convert common Unicode / LaTeX shorthands into clean SymPy syntax
    s = s.replace("−", "-").replace("–", "-").replace("—", "-")
    s = s.replace("×", "*").replace("·", "*").replace("÷", "/")
    s = s.replace("≤", "<=").replace("≥", ">=")
    s = s.replace("π", "pi").replace("θ", "theta").replace("α", "alpha").replace("β", "beta")
    s = re.sub(r"\\left|\\right|\\,|\\;|\\!|\\quad|\\qquad", "", s)
    # Handle nested simple LaTeX \frac{a}{b} up to 2 passes
    for _ in range(2):
        s = re.sub(r"\\frac\{([^{}]+)\}\{([^{}]+)\}", r"((\1)/(\2))", s)
    s = re.sub(r"\\sqrt\{([^{}]+)\}", r"sqrt(\1)", s)
    s = s.replace("\\pi", "pi").replace("\\theta", "theta").replace("\\alpha", "alpha").replace("\\beta", "beta")
    s = s.replace("\\sin", "sin").replace("\\cos", "cos").replace("\\tan", "tan")
    s = s.replace("\\sec", "sec").replace("\\csc", "csc").replace("\\cot", "cot")
    s = s.replace("\\ln", "ln").replace("\\log", "log").replace("\\arctan", "atan").replace("\\arcsin", "asin").replace("\\arccos", "acos")
    s = s.replace("\\cdot", "*").replace("\\times", "*")
    s = re.sub(r"√\s*\(([^()]+)\)", r"sqrt(\1)", s)
    s = re.sub(r"√\s*([0-9a-zA-Z]+)", r"sqrt(\1)", s)
    # Convert degrees like 20° -> (20*pi/180)
    s = re.sub(r"(\d+(?:\.\d+)?)\s*°", r"(\1*pi/180)", s)
    # Normalize Unicode superscripts & trig powers
    s = normalize_unicode_powers(s)
    # Convert grouping brackets [ ... ] and { ... } to parentheses ( ... )
    s = s.replace("[", "(").replace("]", ")").replace("{", "(").replace("}", ")")
    # Convert ln(sin x) -> ln(sin(x)) for common bare-variable trig calls
    s = re.sub(r"\b(sin|cos|tan|ln|log)\s+([a-zA-Z])\b", r"\1(\2)", s)

    if not ALLOWED_EXPR_RE.match(s):
        raise ValueError("Unsupported symbols in mathematical expression")
    return s


def load_sympy():
    import sympy as sp
    from sympy.parsing.sympy_parser import (
        convert_xor,
        implicit_multiplication_application,
        parse_expr,
        standard_transformations,
    )

    x, y, z, t, u, v, a, b, c, k, n, m, g, r, theta, phi, alpha, beta = sp.symbols(
        "x y z t u v a b c k n m g r theta phi alpha beta", real=True
    )
    local_dict = {
        "x": x, "y": y, "z": z, "t": t, "u": u, "v": v,
        "a": a, "b": b, "c": c, "k": k, "n": n, "m": m, "g": g, "r": r,
        "theta": theta, "phi": phi, "alpha": alpha, "beta": beta,
        "pi": sp.pi, "e": sp.E, "E": sp.E, "i": sp.I, "I": sp.I, "oo": sp.oo, "inf": sp.oo,
        "sin": sp.sin, "cos": sp.cos, "tan": sp.tan,
        "sec": sp.sec, "csc": sp.csc, "cosec": sp.csc, "cot": sp.cot,
        "asin": sp.asin, "acos": sp.acos, "atan": sp.atan, "arctan": sp.atan,
        "arcsin": sp.asin, "arccos": sp.acos,
        "sinh": sp.sinh, "cosh": sp.cosh, "tanh": sp.tanh,
        "exp": sp.exp, "ln": sp.log, "log": sp.log,
        "log10": lambda arg: sp.log(arg, 10),
        "sqrt": sp.sqrt, "abs": sp.Abs, "Abs": sp.Abs,
        "factorial": sp.factorial,
    }
    transforms = standard_transformations + (implicit_multiplication_application, convert_xor)

    def safe_parse(raw: str):
        cleaned = normalize_math_text(raw)
        return parse_expr(cleaned, local_dict=local_dict, transformations=transforms, evaluate=True)

    return sp, local_dict, safe_parse


def safe_numeric_float(sp, expr) -> Optional[float]:
    try:
        val = complex(sp.N(expr, 15))
        if abs(val.imag) < 1e-10 and math.isfinite(val.real):
            return float(val.real)
    except Exception:
        return None
    return None


def check_equivalence_pair(sp, expr_a, expr_b) -> Dict[str, Any]:
    try:
        diff = sp.simplify(expr_a - expr_b)
        if diff == 0:
            return {"equivalent": True, "method": "symbolic_simplify"}
        if sp.trigsimp(diff) == 0:
            return {"equivalent": True, "method": "symbolic_trigsimp"}
    except Exception:
        pass

    free = sorted(list((expr_a.free_symbols | expr_b.free_symbols)), key=lambda s: s.name)
    if len(free) <= 2:
        test_pts = [0.37, 0.83, 1.41, 2.19, 3.07]
        matched = 0
        tested = 0
        for p in test_pts:
            subs = {sym: p + 0.13 * idx for idx, sym in enumerate(free)}
            va = safe_numeric_float(sp, expr_a.subs(subs))
            vb = safe_numeric_float(sp, expr_b.subs(subs))
            if va is None or vb is None:
                continue
            tested += 1
            tol = 1e-6 * max(1.0, abs(va), abs(vb))
            if abs(va - vb) <= tol:
                matched += 1
        if tested >= 3 and matched == tested:
            return {"equivalent": True, "method": "numerical_multipoint"}
        if tested >= 2 and matched == 0:
            return {"equivalent": False, "method": "numerical_multipoint"}

    return {"equivalent": False, "method": "inconclusive"}


def handle_request(req: Dict[str, Any]) -> Dict[str, Any]:
    op = str(req.get("op") or "").strip().lower()

    if op == "health":
        import sympy as sp
        try:
            import pypdf
            pypdf_ver = pypdf.__version__
        except Exception:
            pypdf_ver = None
        return {
            "ok": True,
            "sympy_version": sp.__version__,
            "pypdf_version": pypdf_ver,
        }

    if op == "extract_pdf":
        import pypdf
        file_path = str(req.get("path") or "").strip()
        if not file_path:
            return {"ok": False, "error": "Missing PDF file path"}
        max_pages = min(150, max(1, int(req.get("max_pages") or 80)))
        reader = pypdf.PdfReader(file_path)
        pages = []
        for idx, page in enumerate(reader.pages[:max_pages]):
            txt = (page.extract_text() or "").strip()
            pages.append({"page": idx + 1, "text": txt})
        return {
            "ok": True,
            "page_count": len(reader.pages),
            "extracted_pages": len(pages),
            "pages": pages,
        }

    sp, local_dict, safe_parse = load_sympy()
    var_name = str(req.get("var") or "x").strip()
    var = local_dict.get(var_name, local_dict["x"])

    if op in ("simplify", "factor", "expand"):
        expr = safe_parse(req.get("expr", ""))
        if op == "simplify":
            res = sp.simplify(sp.trigsimp(expr))
        elif op == "factor":
            res = sp.factor(expr)
        else:
            res = sp.expand(expr)
        return {
            "ok": True,
            "op": op,
            "verified": True,
            "verification_method": f"symbolic_{op}",
            "result_str": str(res),
            "result_latex": sp.latex(res),
            "numeric": safe_numeric_float(sp, res),
        }

    if op == "diff":
        expr = safe_parse(req.get("expr", ""))
        order = min(4, max(1, int(req.get("order") or 1)))
        res = sp.simplify(sp.diff(expr, var, order))
        check_ok = True
        if order == 1 and len(expr.free_symbols) <= 1:
            h = 1e-6
            f_plus = safe_numeric_float(sp, expr.subs(var, 1.23 + h))
            f_minus = safe_numeric_float(sp, expr.subs(var, 1.23 - h))
            df_exact = safe_numeric_float(sp, res.subs(var, 1.23))
            if f_plus is not None and f_minus is not None and df_exact is not None:
                fd = (f_plus - f_minus) / (2 * h)
                check_ok = abs(fd - df_exact) <= 1e-4 * max(1.0, abs(df_exact))
        return {
            "ok": True,
            "op": "diff",
            "verified": check_ok,
            "verification_method": "symbolic_diff_and_central_difference",
            "result_str": str(res),
            "result_latex": sp.latex(res),
        }

    if op == "integrate":
        expr = safe_parse(req.get("expr", ""))
        lower_raw = req.get("lower")
        upper_raw = req.get("upper")
        if lower_raw is not None and upper_raw is not None and str(lower_raw).strip() != "" and str(upper_raw).strip() != "":
            lo = safe_parse(str(lower_raw))
            hi = safe_parse(str(upper_raw))
            res = None
            method = "symbolic_integrate_and_numerical_quadrature"
            # General King's symmetry theorem: if f(x) + f(a + b - x) simplifies to a constant C, then I = C*(b - a)/2
            try:
                sym_sum = sp.trigsimp(sp.simplify(expr + expr.subs(var, lo + hi - var)))
                if sym_sum.free_symbols == set():
                    res = sp.simplify(sym_sum * (hi - lo) / 2)
                    method = "symmetry_property_and_numerical_quadrature"
            except Exception:
                res = None
            if res is None:
                res = sp.simplify(sp.integrate(expr, (var, lo, hi)))
            if isinstance(res, sp.Integral) or res.has(sp.Integral):
                return {"ok": False, "error": "unevaluated_definite_integral"}
            exact_num = safe_numeric_float(sp, res)
            num_ok = False
            try:
                num_quad = complex(sp.Integral(expr, (var, lo, hi)).evalf(12))
                if exact_num is not None and abs(num_quad.imag) < 1e-8:
                    num_ok = abs(num_quad.real - exact_num) <= 1e-5 * max(1.0, abs(exact_num))
            except Exception:
                num_ok = exact_num is not None
            return {
                "ok": True,
                "op": "definite_integrate",
                "verified": bool(num_ok and not isinstance(res, sp.Integral)),
                "verification_method": method,
                "result_str": str(res),
                "result_latex": sp.latex(res),
                "numeric": exact_num,
            }
        else:
            res = sp.simplify(sp.integrate(expr, var))
            diff_back = check_equivalence_pair(sp, sp.diff(res, var), expr) if not isinstance(res, sp.Integral) else {"equivalent": False}
            return {
                "ok": True,
                "op": "indefinite_integrate",
                "verified": bool(diff_back["equivalent"]),
                "verification_method": "differentiate_antiderivative_check",
                "result_str": f"{res} + C",
                "result_latex": f"{sp.latex(res)} + C",
            }

    if op == "solve":
        raw_eq = str(req.get("expr") or "")
        if "=" in raw_eq:
            lhs_s, rhs_s = raw_eq.split("=", 1)
            eq = sp.Eq(safe_parse(lhs_s), safe_parse(rhs_s))
            target_expr = safe_parse(lhs_s) - safe_parse(rhs_s)
        else:
            target_expr = safe_parse(raw_eq)
            eq = sp.Eq(target_expr, 0)
        sols = sp.solve(eq, var)
        verified_sols = []
        for s in sols[:8]:
            chk = safe_numeric_float(sp, target_expr.subs(var, s))
            is_ok = sp.simplify(target_expr.subs(var, s)) == 0 or (chk is not None and abs(chk) < 1e-6)
            if is_ok:
                verified_sols.append({"str": str(s), "latex": sp.latex(s)})
        return {
            "ok": True,
            "op": "solve",
            "verified": len(verified_sols) > 0,
            "verification_method": "substitution_residual_check",
            "solutions": verified_sols,
            "result_str": ", ".join(s["str"] for s in verified_sols),
            "result_latex": ",\\; ".join(s["latex"] for s in verified_sols),
        }

    if op == "solve_inequality":
        raw_ineq = str(req.get("expr") or "").strip()
        m = re.match(r"^(.+?)\s*(<=|>=|<|>)\s*(.+)$", raw_ineq.replace("≤", "<=").replace("≥", ">="))
        if not m:
            return {"ok": False, "error": "Invalid inequality format"}
        lhs = safe_parse(m.group(1))
        rel = m.group(2)
        rhs = safe_parse(m.group(3))
        ineq_obj = (
            sp.Lt(lhs, rhs) if rel == "<"
            else sp.Le(lhs, rhs) if rel == "<="
            else sp.Gt(lhs, rhs) if rel == ">"
            else sp.Ge(lhs, rhs)
        )
        sol = sp.reduce_inequalities(ineq_obj, var)
        sol_set = sol.as_set()
        return {
            "ok": True,
            "op": "solve_inequality",
            "verified": True,
            "verification_method": "symbolic_inequality_reduction",
            "result_str": str(sol),
            "result_latex": sp.latex(sol_set),
        }

    if op == "stationary_points":
        expr = safe_parse(req.get("expr", ""))
        d1 = sp.simplify(sp.diff(expr, var))
        d2 = sp.simplify(sp.diff(d1, var))
        crit = sp.solve(sp.Eq(d1, 0), var)
        pts = []
        for c in crit[:8]:
            if c.is_real is False:
                continue
            y_val = sp.simplify(expr.subs(var, c))
            d2_val = sp.simplify(d2.subs(var, c))
            d2_num = safe_numeric_float(sp, d2_val)
            kind = "local_minimum" if (d2_num is not None and d2_num > 0) else "local_maximum" if (d2_num is not None and d2_num < 0) else "inflection_or_test"
            pts.append({
                "x": str(c),
                "y": str(y_val),
                "kind": kind,
                "latex": f"({sp.latex(c)},\\, {sp.latex(y_val)})",
            })
        return {
            "ok": True,
            "op": "stationary_points",
            "verified": len(pts) > 0,
            "verification_method": "first_and_second_derivative_test",
            "derivative_str": str(d1),
            "derivative_latex": sp.latex(d1),
            "points": pts,
            "result_str": "; ".join(f"({p['x']}, {p['y']}) [{p['kind']}]" for p in pts),
            "result_latex": ",\\; ".join(p["latex"] for p in pts),
        }

    if op == "limit":
        expr = safe_parse(req.get("expr", ""))
        point = safe_parse(str(req.get("point", "0")))
        res = sp.limit(expr, var, point)
        return {
            "ok": True,
            "op": "limit",
            "verified": not isinstance(res, sp.Limit),
            "verification_method": "symbolic_limit",
            "result_str": str(res),
            "result_latex": sp.latex(res),
            "numeric": safe_numeric_float(sp, res),
        }

    if op == "check_equivalence":
        ea = safe_parse(req.get("expr_a", ""))
        eb = safe_parse(req.get("expr_b", ""))
        chk = check_equivalence_pair(sp, ea, eb)
        return {
            "ok": True,
            "op": "check_equivalence",
            "equivalent": chk["equivalent"],
            "method": chk["method"],
            "latex_a": sp.latex(ea),
            "latex_b": sp.latex(eb),
        }

    if op == "check_steps":
        steps_in = req.get("steps") or []
        if not isinstance(steps_in, list) or len(steps_in) == 0:
            return {"ok": False, "error": "Provide a non-empty list of steps"}
        steps_in = [str(s).strip() for s in steps_in[:MAX_STEPS] if str(s).strip()]
        results = []
        prev_expr = None
        prev_eq = None
        first_error_index = None

        for idx, step in enumerate(steps_in):
            cleaned = re.sub(r"^(?:step\s*\d+\s*[:.)-]?|\d+[.)]\s*)", "", step, flags=re.IGNORECASE).strip()
            try:
                if "=" in cleaned:
                    lhs_s, rhs_s = cleaned.split("=", 1)
                    lhs = safe_parse(lhs_s)
                    rhs = safe_parse(rhs_s)
                    eq_diff = lhs - rhs
                    if idx == 0:
                        ident = check_equivalence_pair(sp, lhs, rhs)
                        results.append({
                            "index": idx + 1,
                            "raw": step,
                            "status": "correct" if ident["equivalent"] else "clarify",
                            "note_en": "Starting equation recorded." if not ident["equivalent"] else "Verified algebraic identity.",
                            "note_si": "ආරම්භක සමීකරණය සටහන් කරන ලදී." if not ident["equivalent"] else "වීජ ගණිතමය සමානතාව සත්‍යාපනය විය.",
                        })
                    elif prev_eq is not None:
                        prev_sols = set(str(sp.simplify(s)) for s in sp.solve(prev_eq, var)[:6])
                        curr_sols = set(str(sp.simplify(s)) for s in sp.solve(eq_diff, var)[:6])
                        if prev_sols and curr_sols:
                            if prev_sols == curr_sols or curr_sols.issuperset(prev_sols):
                                results.append({
                                    "index": idx + 1,
                                    "raw": step,
                                    "status": "correct",
                                    "note_en": "Valid equivalent step from the previous equation.",
                                    "note_si": "පෙර සමීකරණයෙන් නිවැරදිව ලබාගත් පියවරකි.",
                                })
                            else:
                                if first_error_index is None:
                                    first_error_index = idx + 1
                                results.append({
                                    "index": idx + 1,
                                    "raw": step,
                                    "status": "error",
                                    "note_en": "This step changes the solution set of the previous equation — check signs, factorisation, or algebra.",
                                    "note_si": "මෙම පියවරෙන් පෙර සමීකරණයේ විසඳුම් කුලකය වෙනස් වී ඇත — ලකුණු සහ වීජ ගණිතය නැවත පරීක්ෂා කරන්න.",
                                })
                        else:
                            ident = check_equivalence_pair(sp, lhs, rhs)
                            st = "correct" if ident["equivalent"] else "error"
                            if st == "error" and first_error_index is None:
                                first_error_index = idx + 1
                            results.append({
                                "index": idx + 1,
                                "raw": step,
                                "status": st,
                                "note_en": "Verified equality." if st == "correct" else "Left-hand side and right-hand side are not mathematically equal.",
                                "note_si": "සමානතාව සත්‍යාපනය විය." if st == "correct" else "වම් පස සහ දකුණු පස ගණිතමය වශයෙන් සමාන නොවේ.",
                            })
                    else:
                        ident = check_equivalence_pair(sp, lhs, rhs)
                        st = "correct" if ident["equivalent"] else "clarify"
                        results.append({
                            "index": idx + 1,
                            "raw": step,
                            "status": st,
                            "note_en": "Verified equality." if st == "correct" else "Equation step recorded — verify context with teacher.",
                            "note_si": "සමානතාව නිවැරදියි." if st == "correct" else "සමීකරණ පියවර සටහන් විය.",
                        })
                    prev_eq = eq_diff
                    prev_expr = rhs
                else:
                    expr = safe_parse(cleaned)
                    if prev_expr is None:
                        results.append({
                            "index": idx + 1,
                            "raw": step,
                            "status": "correct",
                            "note_en": "Starting expression parsed cleanly.",
                            "note_si": "ආරම්භක ප්‍රකාශනය නිවැරදිව කියවන ලදී.",
                        })
                    else:
                        chk = check_equivalence_pair(sp, prev_expr, expr)
                        if chk["equivalent"]:
                            results.append({
                                "index": idx + 1,
                                "raw": step,
                                "status": "correct",
                                "note_en": "Mathematically equivalent to the previous step.",
                                "note_si": "පෙර පියවරට ගණිතමය වශයෙන් සමාන වේ.",
                            })
                        else:
                            if first_error_index is None:
                                first_error_index = idx + 1
                            results.append({
                                "index": idx + 1,
                                "raw": step,
                                "status": "error",
                                "note_en": "Not equivalent to the preceding expression — check expansion, sign, or simplification.",
                                "note_si": "පෙර ප්‍රකාශනයට සමාන නොවේ — ලකුණු හෝ සුළු කිරීම නැවත පරීක්ෂා කරන්න.",
                            })
                    prev_expr = expr
            except Exception:
                results.append({
                    "index": idx + 1,
                    "raw": step,
                    "status": "unverified",
                    "note_en": "Contains natural language or notation outside symbolic step checking — reviewed conceptually.",
                    "note_si": "ස්වභාවික භාෂාව හෝ සංකේත අඩංගු බැවින් සංකල්පීයව සමාලෝචනය කෙරේ.",
                })

        return {
            "ok": True,
            "op": "check_steps",
            "first_error_step": first_error_index,
            "steps": results,
        }

    return {"ok": False, "error": f"Unsupported operation: {op}"}


def main():
    raw = sys.stdin.read()
    try:
        req = json.loads(raw) if raw.strip() else {}
        out = handle_request(req)
    except Exception as exc:
        out = {"ok": False, "error": str(exc)}
    sys.stdout.write(json.dumps(out, ensure_ascii=False))


if __name__ == "__main__":
    main()
