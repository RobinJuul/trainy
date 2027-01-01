# Builds the app for the computer this runs on: uv run pyinstaller packaging/app.spec
import importlib.metadata, pathlib, sys, tomllib

root = pathlib.Path(SPECPATH).parent
version = tomllib.loads((root / "pyproject.toml").read_text(encoding="utf-8"))["project"]["version"]
name = "Training Dashboard"

# the licences of everything that gets packed in
libraries = pathlib.Path(workpath) / "THIRD-PARTY-LICENSES.txt"
libraries.parent.mkdir(parents=True, exist_ok=True)
with libraries.open("w", encoding="utf-8") as f:
    for d in sorted(importlib.metadata.distributions(), key=lambda d: d.metadata["Name"].lower()):
        f.write(f"\n{'=' * 80}\n{d.metadata['Name']} {d.version}  {d.metadata.get('Home-page') or ''}\n")
        for p in d.files or []:
            if ".dist-info" in str(p) and any(w in p.name.upper() for w in ("LICENSE", "LICENCE", "COPYING", "NOTICE")):
                f.write("\n" + p.locate().read_text(encoding="utf-8", errors="replace"))

a = Analysis([str(root / "app.py")], pathex=[str(root), str(root / "tests")],
             datas=[(str(root / "page"), "page"), (str(root / "pyproject.toml"), "."),
                    (str(root / "LICENSE"), "."), (str(libraries), ".")],
             hiddenimports=["check_app"], excludes=["tkinter", "rich", "pygments", "markdown_it", "setuptools", "pydoc", "unittest"])
exe = EXE(PYZ(a.pure), a.scripts, exclude_binaries=True, name=name, console=False, upx=False,
          icon=str(root / "packaging" / ("icon.ico" if sys.platform == "win32" else "icon.icns")))
files = COLLECT(exe, a.binaries, a.datas, name=name, upx=False)
if sys.platform == "darwin":
    BUNDLE(files, name=f"{name}.app", icon=str(root / "packaging/icon.icns"), bundle_identifier="com.robinjuul.training-dashboard",
           version=version, info_plist={"LSMinimumSystemVersion": "13.0", "NSHighResolutionCapable": True,
                                        "NSRequiresAquaSystemAppearance": False, "LSApplicationCategoryType": "public.app-category.healthcare-fitness"})
