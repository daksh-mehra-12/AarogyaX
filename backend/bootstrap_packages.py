import os
import sys
import io
import json
import platform
import tempfile
import importlib
import importlib.util
import zipfile
import urllib.request
from concurrent.futures import ThreadPoolExecutor

try:
    import fcntl
except ImportError:
    fcntl = None  # Windows does not provide fcntl

BASE_DIR = os.path.abspath(os.path.dirname(__file__))
PROJECT_ROOT = os.path.abspath(os.path.join(BASE_DIR, ".."))
LEGACY_PY_PKGS = os.path.join(PROJECT_ROOT, ".python_packages")
TMP_DIR = tempfile.gettempdir()
PY_PKGS = os.path.join(TMP_DIR, "aarogya_python_packages")
PY_ABI = f"{sys.version_info.major}{sys.version_info.minor}"
CP_TAG = f"cp{PY_ABI}"
SO_SUFFIX = f".cpython-{PY_ABI}-x86_64-linux-gnu.so"
READY_MARKER = os.path.join(PY_PKGS, f".ready_v6_{CP_TAG}")
LOCK_FILE = os.path.join(TMP_DIR, "aarogya_py_bootstrap.lock")

os.makedirs(PY_PKGS, exist_ok=True)

# Remove corrupted legacy .python_packages from sys.path if present
sys.path[:] = [
    p for p in sys.path
    if os.path.abspath(p) != LEGACY_PY_PKGS and not p.endswith(".python_packages")
]

for p in (PROJECT_ROOT, BASE_DIR, PY_PKGS):
    if p not in sys.path:
        sys.path.insert(0, p)

# Pure-Python (py3-none-any) wheels compatible with any Python 3.x runtime
PURE_PYTHON_WHEELS = [
    (
        "typing_extensions.py",
        "https://files.pythonhosted.org/packages/49/d3/b8441a820a491ddfc024b0b0cf0393375b75ea13866d9c66727e54c2fc80/typing_extensions-4.16.0-py3-none-any.whl",
    ),
    (
        "annotated_types/__init__.py",
        "https://files.pythonhosted.org/packages/99/91/8acff4f5e50511b911bbccb72b8628a49c68ce14148cd9f6431094859a90/annotated_types-0.8.0-py3-none-any.whl",
    ),
    (
        "pydantic/__init__.py",
        "https://files.pythonhosted.org/packages/f4/3c/8cc1cc84deffa6e25d2d0c688ebb80635dfdbf1dbea3e30c541c8cf4d860/pydantic-2.10.6-py3-none-any.whl",
    ),
    (
        "sniffio/__init__.py",
        "https://files.pythonhosted.org/packages/e9/44/75a9c9421471a6c4805dbf2356f7c181a29c1879239abab1ea2cc8f38b40/sniffio-1.3.1-py3-none-any.whl",
    ),
    (
        "exceptiongroup/__init__.py",
        "https://files.pythonhosted.org/packages/8a/0e/97c33bf5009bdbac74fd2beace167cab3f978feb69cc36f1ef79360d6c4e/exceptiongroup-1.3.1-py3-none-any.whl",
    ),
    (
        "idna/idnadata.py",
        "https://files.pythonhosted.org/packages/58/a2/bb081bab032533a855d44de1d56f8e8426114ff1ba5d1f07a438a0a654f8/idna-3.20-py3-none-any.whl",
    ),
    (
        "anyio/__init__.py",
        "https://files.pythonhosted.org/packages/12/b8/4bd346e22b28902df4d651910f5242c28d84e4a5c2435ca5c3f797ed7e2e/anyio-4.15.1-py3-none-any.whl",
    ),
    (
        "starlette/routing.py",
        "https://files.pythonhosted.org/packages/d9/61/f2b52e107b1fc8944b33ef56bf6ac4ebbe16d91b94d2b87ce013bf63fb84/starlette-0.45.3-py3-none-any.whl",
    ),
    (
        "fastapi/routing.py",
        "https://files.pythonhosted.org/packages/8f/7d/2d6ce181d7a5f51dedb8c06206cbf0ec026a99bf145edd309f9e17c3282f/fastapi-0.115.8-py3-none-any.whl",
    ),
    (
        "h11/_util.py",
        "https://files.pythonhosted.org/packages/04/4b/29cac41a4d98d144bf5f6d33995617b185d14b22401f75ca86f384e87ff1/h11-0.16.0-py3-none-any.whl",
    ),
    (
        "click/__init__.py",
        "https://files.pythonhosted.org/packages/58/50/6c0d534c5f134586a8e1ba4e330569e32f057e33372ae556463212fb4cd3/click-8.5.0-py3-none-any.whl",
    ),
    (
        "uvicorn/main.py",
        "https://files.pythonhosted.org/packages/61/14/33a3a1352cfa71812a3a21e8c9bfb83f60b0011f5e36f2b1399d51928209/uvicorn-0.34.0-py3-none-any.whl",
    ),
    (
        "sqlalchemy/util/__init__.py",
        "https://files.pythonhosted.org/packages/aa/e4/592120713a314621c692211eba034d09becaf6bc8848fabc1dc2a54d8c16/SQLAlchemy-2.0.38-py3-none-any.whl",
    ),
    (
        "werkzeug/security.py",
        "https://files.pythonhosted.org/packages/a1/38/df03f564f43cec2684823f3cccae1a652ee7face1cbaa76fb223096e64d7/werkzeug-3.1.9-py3-none-any.whl",
    ),
    (
        "jwt/__init__.py",
        "https://files.pythonhosted.org/packages/50/ca/44de4e75f8aadc457f0634be3b542815078ded46dca30efb960edeecad6e/pyjwt-2.15.1-py3-none-any.whl",
    ),
    (
        "joblib/externals/cloudpickle/__init__.py",
        "https://files.pythonhosted.org/packages/91/29/df4b9b42f2be0b623cbd5e2140cafcaa2bef0759a00b7b70104dcfe2fb51/joblib-1.4.2-py3-none-any.whl",
    ),
    (
        "threadpoolctl.py",
        "https://files.pythonhosted.org/packages/43/3f/f88a53f60a472b46f4023f56d204dd7de33d34c5d2acbfa0d70a674e639e/threadpoolctl-3.7.0-py3-none-any.whl",
    ),
    (
        "six.py",
        "https://files.pythonhosted.org/packages/b7/ce/149a00dd41f10bc29e5921b496af8b574d8413afcd5e30dfa0ed46c2cc5e/six-1.17.0-py2.py3-none-any.whl",
    ),
    (
        "pytz/__init__.py",
        "https://files.pythonhosted.org/packages/4f/ef/c66110d46fb800dda0bf33164182dfadabe26a90e4476844d502a23dca8e/pytz-2026.5-py2.py3-none-any.whl",
    ),
    (
        "tzdata/__init__.py",
        "https://files.pythonhosted.org/packages/0a/66/9a06c2227fedfd4919f0eaaa8b94377d9730882a7e4f95823c9a331ab5e1/tzdata-2026.6-py2.py3-none-any.whl",
    ),
    (
        "dateutil/tz/tz.py",
        "https://files.pythonhosted.org/packages/5a/17/cebee01d1c0c1441174cf0456ddc91b280d79acb65340c05e41d77866ee8/python_dateutil-3.0.0-py2.py3-none-any.whl",
    ),
    (
        "chardet/__init__.py",
        "https://files.pythonhosted.org/packages/38/6f/f5fbc992a329ee4e0f288c1fe0e2ad9485ed064cac731ed2fe47dcc38cbf/chardet-5.2.0-py3-none-any.whl",
    ),
    (
        "reportlab/platypus/__init__.py",
        "https://files.pythonhosted.org/packages/73/12/6444906db1bc65d3a8118afb089d53c7eeca0726164f51eb3599de1d0665/reportlab-4.2.5-py3-none-any.whl",
    ),
    (
        "certifi/__init__.py",
        "https://files.pythonhosted.org/packages/32/d1/a3652fe2c19134d0d15922177821d863cbd7e842d53a21bbe7e8e3a1b5ac/certifi-2026.10.23-py3-none-any.whl",
    ),
    (
        "httpcore/__init__.py",
        "https://files.pythonhosted.org/packages/7e/f5/f66802a942d491edb555dd61e3a9961140fd64c90bce1eafd741609d334d/httpcore-1.0.9-py3-none-any.whl",
    ),
    (
        "httpx/_utils.py",
        "https://files.pythonhosted.org/packages/2a/39/e50c7c3a983047577ee07d2a9e53faf5a69493943ec3f6a384bdc792deb2/httpx-0.28.1-py3-none-any.whl",
    ),
]

# Compiled C-extension wheels indexed by Python ABI tag (cp310, cp311) with PyPI fallback
COMPILED_WHEELS_SPEC = [
    (
        f"pydantic_core/_pydantic_core{SO_SUFFIX}",
        "pydantic_core",
        "2.27.2",
        {
            "cp310": "https://files.pythonhosted.org/packages/32/90/3b15e31b88ca39e9e626630b4c4a1f5a0dfd09076366f4219429e6786076/pydantic_core-2.27.2-cp310-cp310-manylinux_2_17_x86_64.manylinux2014_x86_64.whl",
            "cp311": "https://files.pythonhosted.org/packages/a8/7c/b860618c25678bbd6d1d99dbdfdf0510ccb50790099b963ff78a124b754f/pydantic_core-2.27.2-cp311-cp311-manylinux_2_17_x86_64.manylinux2014_x86_64.whl",
        },
    ),
    (
        f"greenlet/_greenlet{SO_SUFFIX}",
        "greenlet",
        "3.1.1",
        {
            "cp310": "https://files.pythonhosted.org/packages/fb/2f/3850b867a9af519794784a7eeed1dd5bc68ffbcc5b28cef703711025fd0a/greenlet-3.1.1-cp310-cp310-manylinux_2_17_x86_64.manylinux2014_x86_64.whl",
            "cp311": "https://files.pythonhosted.org/packages/15/85/72f77fc02d00470c86a5c982b8daafdf65d38aefbbe441cebff3bf7037fc/greenlet-3.1.1-cp311-cp311-manylinux_2_17_x86_64.manylinux2014_x86_64.whl",
        },
    ),
    (
        f"markupsafe/_speedups{SO_SUFFIX}",
        "MarkupSafe",
        "3.0.2",
        {
            "cp310": "https://files.pythonhosted.org/packages/22/35/137da042dfb4720b638d2937c38a9c2df83fe32d20e8c8f3185dbfef05f7/MarkupSafe-3.0.2-cp310-cp310-manylinux_2_17_x86_64.manylinux2014_x86_64.whl",
            "cp311": "https://files.pythonhosted.org/packages/f1/a4/aefb044a2cd8d7334c8a47d3fb2c9f328ac48cb349468cc31c20b539305f/MarkupSafe-3.0.2-cp311-cp311-manylinux_2_17_x86_64.manylinux2014_x86_64.whl",
        },
    ),
    (
        f"numpy/_core/_multiarray_umath{SO_SUFFIX}",
        "numpy",
        "2.2.6",
        {
            "cp310": "https://files.pythonhosted.org/packages/b4/63/3de6a34ad7ad6646ac7d2f55ebc6ad439dbbf9c4370017c50cf403fb19b5/numpy-2.2.6-cp310-cp310-manylinux_2_17_x86_64.manylinux2014_x86_64.whl",
            "cp311": "https://files.pythonhosted.org/packages/b3/dd/2238b898e51bd6d389b7389ffb20d7f4c10066d80351187ec8e303a5a475/numpy-2.2.6-cp311-cp311-manylinux_2_17_x86_64.manylinux2014_x86_64.whl",
        },
    ),
    (
        f"scipy/sparse/_sparsetools{SO_SUFFIX}",
        "scipy",
        "1.14.1",
        {
            "cp310": "https://files.pythonhosted.org/packages/47/78/b0c2c23880dd1e99e938ad49ccfb011ae353758a2dc5ed7ee59baff684c3/scipy-1.14.1-cp310-cp310-manylinux_2_17_x86_64.manylinux2014_x86_64.whl",
            "cp311": "https://files.pythonhosted.org/packages/93/6b/701776d4bd6bdd9b629c387b5140f006185bd8ddea16788a44434376b98f/scipy-1.14.1-cp311-cp311-manylinux_2_17_x86_64.manylinux2014_x86_64.whl",
        },
    ),
    (
        f"sklearn/__check_build/_check_build{SO_SUFFIX}",
        "scikit-learn",
        "1.6.1",
        {
            "cp310": "https://files.pythonhosted.org/packages/b7/91/ab3c697188f224d658969f678be86b0968ccc52774c8ab4a86a07be13c25/scikit_learn-1.6.1-cp310-cp310-manylinux_2_17_x86_64.manylinux2014_x86_64.whl",
            "cp311": "https://files.pythonhosted.org/packages/a8/f3/62fc9a5a659bb58a03cdd7e258956a5824bdc9b4bb3c5d932f55880be569/scikit_learn-1.6.1-cp311-cp311-manylinux_2_17_x86_64.manylinux2014_x86_64.whl",
        },
    ),
    (
        f"pandas/_libs/algos{SO_SUFFIX}",
        "pandas",
        "2.2.3",
        {
            "cp310": "https://files.pythonhosted.org/packages/44/50/7db2cd5e6373ae796f0ddad3675268c8d59fb6076e66f0c339d61cea886b/pandas-2.2.3-cp310-cp310-manylinux_2_17_x86_64.manylinux2014_x86_64.whl",
            "cp311": "https://files.pythonhosted.org/packages/cd/5f/4dba1d39bb9c38d574a9a22548c540177f78ea47b32f99c0ff2ec499fac5/pandas-2.2.3-cp311-cp311-manylinux_2_17_x86_64.manylinux2014_x86_64.whl",
        },
    ),
    (
        f"PIL/_imaging{SO_SUFFIX}",
        "pillow",
        "11.1.0",
        {
            "cp310": "https://files.pythonhosted.org/packages/02/80/79f99b714f0fc25f6a8499ecfd1f810df12aec170ea1e32a4f75746051ce/pillow-11.1.0-cp310-cp310-manylinux_2_17_x86_64.manylinux2014_x86_64.whl",
            "cp311": "https://files.pythonhosted.org/packages/e4/c2/e25199e7e4e71d64eeb869f5b72c7ddec70e0a87926398785ab944d92375/pillow-11.1.0-cp311-cp311-manylinux_2_17_x86_64.manylinux2014_x86_64.whl",
        },
    ),
]


def _resolve_wheel_url(pkg_name: str, version: str, url_map: dict) -> str:
    if CP_TAG in url_map:
        return url_map[CP_TAG]
    # Dynamic fallback via PyPI JSON API for any other Python ABI
    api_url = f"https://pypi.org/pypi/{pkg_name}/{version}/json"
    data = json.loads(urllib.request.urlopen(api_url, timeout=30).read())
    for u in data.get("urls", []):
        fn = u.get("filename", "")
        if (
            fn.endswith(".whl")
            and CP_TAG in fn
            and "manylinux" in fn
            and "x86_64" in fn
            and "musllinux" not in fn
        ):
            return u["url"]
    raise RuntimeError(f"Could not resolve wheel for {pkg_name}=={version} ({CP_TAG})")


def _get_required_wheels():
    wheels = list(PURE_PYTHON_WHEELS)
    for sentinel, pkg_name, ver, url_map in COMPILED_WHEELS_SPEC:
        wheels.append((sentinel, _resolve_wheel_url(pkg_name, ver, url_map)))
    return wheels


def _has_sentinel(rel_path: str) -> bool:
    full = os.path.join(PY_PKGS, rel_path)
    return os.path.isfile(full) and os.path.getsize(full) > 0


def _atomic_extract_wheel(item):
    _sentinel, url = item
    req = urllib.request.urlopen(url, timeout=60)
    data = req.read()
    pid = os.getpid()
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        for member in z.infolist():
            if member.is_dir():
                os.makedirs(os.path.join(PY_PKGS, member.filename), exist_ok=True)
                continue
            target_path = os.path.join(PY_PKGS, member.filename)
            os.makedirs(os.path.dirname(target_path), exist_ok=True)
            tmp_path = f"{target_path}.tmp.{pid}"
            with z.open(member) as src, open(tmp_path, "wb") as dst:
                dst.write(src.read())
            os.replace(tmp_path, target_path)


CORE_MODULES = (
    "fastapi",
    "uvicorn",
    "pydantic",
    "sqlalchemy",
    "werkzeug",
    "jwt",
    "sklearn",
    "pandas",
    "numpy",
    "reportlab",
    "PIL",
)


def _core_packages_already_installed() -> bool:
    return all(importlib.util.find_spec(mod) is not None for mod in CORE_MODULES)


def ensure_packages():
    # If packages are already installed in the active Python environment (e.g. virtualenv on Windows/macOS/Linux), skip wheel bootstrap
    if _core_packages_already_installed():
        return

    # Automated Linux x86_64 wheel provisioning only applies on Linux x86_64 containers
    is_linux_x64 = platform.system() == "Linux" and platform.machine().lower() in ("x86_64", "amd64")
    if not is_linux_x64:
        missing_mods = [m for m in CORE_MODULES if importlib.util.find_spec(m) is None]
        raise RuntimeError(
            f"Missing Python packages ({', '.join(missing_mods)}). "
            f"Please install backend dependencies on {platform.system()} ({platform.machine()}) via: "
            f"pip install -r requirements.txt"
        )

    required_wheels = _get_required_wheels()
    if os.path.isfile(READY_MARKER) and all(_has_sentinel(s) for s, _ in required_wheels):
        return

    with open(LOCK_FILE, "a+") as lock_fp:
        if fcntl is not None:
            fcntl.flock(lock_fp, fcntl.LOCK_EX)
        try:
            if os.path.isfile(READY_MARKER) and all(_has_sentinel(s) for s, _ in required_wheels):
                importlib.invalidate_caches()
                return
            missing = [(s, u) for s, u in required_wheels if not _has_sentinel(s)]
            if missing:
                print(
                    f"[Bootstrap] Provisioning {len(missing)} Python {sys.version_info.major}.{sys.version_info.minor} package(s) in {PY_PKGS}...",
                    flush=True,
                )
                with ThreadPoolExecutor(max_workers=8) as pool:
                    list(pool.map(_atomic_extract_wheel, missing))
                print(
                    f"[Bootstrap] Provisioned {len(missing)} Python {sys.version_info.major}.{sys.version_info.minor} package(s) successfully.",
                    flush=True,
                )
            with open(READY_MARKER, "w") as f:
                f.write("ok\n")
            importlib.invalidate_caches()
        finally:
            if fcntl is not None:
                fcntl.flock(lock_fp, fcntl.LOCK_UN)


if __name__ == "__main__":
    ensure_packages()
    print(f"[Bootstrap] All backend Python packages verified in {PY_PKGS} for {CP_TAG}!", flush=True)
