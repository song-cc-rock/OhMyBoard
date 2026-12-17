"""用本机的 64 位 CPython 3.11 构建随应用分发的 Windows 同步运行时。"""

import shutil
import sys
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

if sys.platform != "win32" or sys.version_info[:2] != (3, 11) or sys.maxsize <= 2**32:
    sys.exit("请使用 Windows 64 位 Python 3.11 构建")

base = Path(sys.base_prefix)
lib = base / "Lib"
out = Path(__file__).resolve().parent / "python"
out.mkdir(exist_ok=True)

for name in ("python.exe", "python311.dll", "vcruntime140.dll", "vcruntime140_1.dll", "LICENSE.txt"):
    shutil.copyfile(base / name, out / name)
for name in ("_sqlite3.pyd", "sqlite3.dll", "unicodedata.pyd"):
    shutil.copyfile(base / "DLLs" / name, out / name)

# 只打包标准库模块和同步需要的包，不递归复制 Lib 或第三方依赖。
with ZipFile(out / "python311.zip", "w", ZIP_DEFLATED) as archive:
    for module in lib.glob("*.py"):
        if module.stem in sys.stdlib_module_names:
            archive.write(module, module.name)
    for package in ("collections", "encodings", "html", "importlib", "json", "logging", "re", "sqlite3", "urllib"):
        for module in (lib / package).glob("*.py"):
            archive.write(module, module.relative_to(lib))

# 固定模块查找路径，禁用 site 和用户环境中的 Python 包。
(out / "python311._pth").write_text("python311.zip\n.\n", encoding="ascii")
