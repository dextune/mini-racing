"""Build fleet GLBs. Usage: python scripts/fleet/build.py [key or category ...]"""
from importlib import import_module
import json
from pathlib import Path
import subprocess
import sys

from glb import BinaryScene
from vehicle import Vehicle

ROOT = Path(__file__).resolve().parents[2]
AUTHORS = {
    'street_food': 'market', 'heavy_construction': 'heavy', 'rural_agri': 'farm',
    'emergency_civic': 'civic', 'rare_novelty': 'novelty', 'rally_motorsport': 'rally',
}
ORIGINALS = {'pojangmacha', 'truck', 'yellow', 'hatch', 'pickup', 'coupe', 'tiller'}


def catalog():
    script = """global.window={}; require('./js/core/vehicleCatalog.js');
                console.log(JSON.stringify(window.MRC.VehicleCatalog.CATALOG));"""
    return json.loads(subprocess.check_output(['node', '-e', script], cwd=ROOT))


def main(filters):
    entries = [v for v in catalog() if v['key'] not in ORIGINALS]
    valid = {v['key'] for v in entries} | set(AUTHORS)
    if filters - valid:
        sys.exit(f'Unknown vehicle or category: {filters - valid}')
    for v in entries:
        key, category = v['key'], v['category']
        if filters and not filters.intersection([key, category]):
            continue
        model = Vehicle(v)
        import_module(AUTHORS[category]).build(model)
        model.wheels()
        scene = BinaryScene(model)
        path = ROOT/'assets'/'models'/(key+'.glb')
        scene.write(path)
        print(f'{key:24} {scene.tris:6} triangles  {scene.vertices:5} vertices  {scene.draws:2} draws  {path.stat().st_size/1024:6.1f} KiB')


if __name__ == '__main__':
    main(set(sys.argv[1:]))
