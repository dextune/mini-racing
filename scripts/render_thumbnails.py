"""Render the garage catalog from the actual Three.js preview assemblies.

Install Python Playwright and its Chromium browser or set CHROMIUM_PATH.
No server, external requests or optional textures are required.
"""
import base64
import os
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / 'assets' / 'thumbnails'

STUDIO = """() => {
  const engine = MRC.Engine.createEngine(document.getElementById('canvas-container'));
  const {MAT, createNormalMapFromHeight} = MRC.Materials.createMaterials(engine);
  MRC.Weathering.enhanceMaterials(engine, MAT, createNormalMapFromHeight);
  MRC.SpecialVehicleBuilder.setSharedWheelFactory(
    MRC.WheelRig.createWheelRigFactory(engine, MAT, createNormalMapFromHeight));

  const w = 320, h = 192;
  const renderer = new THREE.WebGLRenderer({alpha:true, antialias:true});
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.93;
  renderer.setSize(w*3, h*3);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', {willReadFrequently:true});
  ctx.imageSmoothingQuality = 'high';
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xf0f6ff, 0xa6a2a0, 0.98));
  const key = new THREE.DirectionalLight(0xffeddc, 1.32);
  key.position.set(3.5, 7, 4.2);
  const rim = new THREE.DirectionalLight(0xbedcff, 1.25);
  rim.position.set(-3, 4, -2);
  scene.add(key, rim);

  window.makeThumbnail = async (index) => {
    const v = MRC.VehicleCatalog.CATALOG[index];
    const model = await new Promise((resolve,reject) => {
      const timeout = setTimeout(() => reject(Error('Missing GLB for '+v.key)), 8000);
      MRC.SpecialVehicleBuilder.buildPreviewMesh(v, engine, MAT, ready => {
        clearTimeout(timeout);
        resolve(ready);
      });
    });
    if(model.userData.modelSlot.userData.loadedKey !== v.glbKey) throw Error(v.key);
    // Do not include ground decals in the projected extent.
    model.traverse(n => {
      if(n.isMesh && n.material.transparent && !n.material.depthWrite &&
          n.material.isMeshBasicMaterial) n.visible = false;
    });
    scene.add(model);
    model.updateMatrixWorld(true);
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .01, 60);
    camera.position.set(3.6, 2.1, 6.4);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    const box = new THREE.Box3(), pt = new THREE.Vector3();
    model.traverseVisible(n => {
      if(!n.isMesh) return;
      const a = n.geometry.attributes.position;
      const mat = new THREE.Matrix4().multiplyMatrices(camera.matrixWorldInverse, n.matrixWorld);
      for(let i=0; i<a.count; i++) box.expandByPoint(pt.fromBufferAttribute(a,i).applyMatrix4(mat));
    });
    const ctr = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
    const dx = Math.max(size.x, size.y*w/h)*.528, dy = dx*h/w;
    Object.assign(camera, {left:ctr.x-dx, right:ctr.x+dx, bottom:ctr.y-dy, top:ctr.y+dy});
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(renderer.domElement,0,0,w,h);
    const rgba = ctx.getImageData(0,0,w,h).data;
    let pixels = 0;
    for(let j=3; j<rgba.length; j+=4) if(rgba[j]>100) pixels++;
    if(pixels < w*h*.16 || pixels > w*h*.91) throw Error('Check framing for '+v.key);
    scene.remove(model);
    MRC.AssetLoader.disposeStandIn(model);
    return [v.key, canvas.toDataURL('image/webp', .93)];
  };
  return MRC.VehicleCatalog.CATALOG.length;
}"""


def local(route):
    url = urlparse(route.request.url)
    source = (ROOT / url.path.lstrip('/')).resolve()
    if url.hostname != 'garage.test' or ROOT not in source.parents:
        route.abort()
    elif source == ROOT / 'js/main.js':
        # Load the runtime modules without starting the race or the UI.
        route.fulfill(body='/* studio */', content_type='application/javascript')
    else:
        route.fulfill(path=source)


def main():
    DEST.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pl:
        browser = pl.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),
                                     args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader'])
        page = browser.new_page()
        page.route('**/*', local)
        page.goto('http://garage.test/index.html')
        count = page.evaluate(STUDIO)
        for i in range(count):
            key, data = page.evaluate('i => makeThumbnail(i)', i)
            if not data.startswith('data:image/webp;base64,') or not key.isidentifier():
                raise RuntimeError(f'Invalid thumbnail for {key}')
            (DEST / (key + '.webp')).write_bytes(base64.b64decode(data.split(',')[1]))
        browser.close()
    print(f'Rendered {count} garage thumbnails')


if __name__ == '__main__':
    main()
