#!/usr/bin/env python3
"""Validate the actual replacement ZIP against a clean extracted V1 repo.
Run optionally with --build to independently install from lockfile and compile the overlaid tree.
"""
import argparse,json,tempfile,pathlib,subprocess,zipfile,hashlib,os
root=pathlib.Path(__file__).resolve().parents[1]
ap=argparse.ArgumentParser();ap.add_argument('--base',default=str(root/'Samudra_Nusantara_Port_Twin.zip'));ap.add_argument('--upgrade',default=str(root/'Samudra_Nusantara_Port_Twin_V2.zip'));ap.add_argument('--build',action='store_true');a=ap.parse_args()
required=['package.json','package-lock.json','tsconfig.json','vercel.json','index.html','src/App.tsx','src/model.ts','src/portGeometry.ts','src/portMotion.ts','src/PortScene.tsx','docs/V2_QA.md']
def validate(z):
 names=z.namelist();assert len(names)==len(set(names)),'duplicate ZIP member'
 for name in names:
  p=pathlib.PurePosixPath(name);assert not p.is_absolute() and '..' not in p.parts,'unsafe path'
  assert not any(part in {'.git','node_modules','.env','.codex'} for part in p.parts),'unexpected repo metadata or sensitive config'
 assert z.testzip() is None
 return set(names)
with zipfile.ZipFile(a.base) as old,zipfile.ZipFile(a.upgrade) as new:
 old_names=validate(old);new_names=validate(new);assert all(p in new_names for p in required),sorted(set(required)-new_names)
 with tempfile.TemporaryDirectory(prefix='v2-overlay-qa-') as d:
  p=pathlib.Path(d);old.extractall(p);new.extractall(p)
  for n in new_names:
   if n.endswith('/'):continue
   assert hashlib.sha256((p/n).read_bytes()).digest()==hashlib.sha256(new.read(n)).digest(),n
  setting=json.loads((p/'vercel.json').read_text());assert setting.get('outputDirectory')=='dist';assert json.loads((p/'package.json').read_text())['scripts']['build'];assert (p/'src/model.ts').read_text().find("MODEL_VERSION='2.0.0'")>=0
  report={'filesInV1':len(old_names),'filesInV2':len(new_names),'overlappingFiles':len(old_names & new_names),'newFiles':len(new_names-old_names),'checkedByteIdentity':True,'rootLayoutPreserved':True,'vercel':setting,'upgradeSha256':hashlib.sha256(pathlib.Path(a.upgrade).read_bytes()).hexdigest()}
  if a.build:
   subprocess.run(['npm','ci','--offline'],cwd=p,check=True,timeout=180)
   subprocess.run(['npm','run','build'],cwd=p,check=True,timeout=180)
   report['cleanOverlayBuild']=True
  print(json.dumps(report,indent=2));(root/'docs'/'v2-zip-overlay.json').write_text(json.dumps(report,indent=2))
