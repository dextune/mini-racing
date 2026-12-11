/**
 * Asynchronous Binary GLB Asset Loader with URL Scene Caching (`MRC.AssetLoader`):
 * - Caches loaded GLTF scenes by `url` so returning to Garage and re-launching with any
 *   GLB vehicle clones instantaneously without re-fetching!
 * - `hydrateFleetVehicles(engine, MAT, fleet)`: hydrates ONLY entries where
 *   `entry.schema.glbKey && MODEL_PATHS[entry.schema.glbKey]`.
 * - Binds `Lanterns` (Pojangmacha pendulum), `Flywheel` (Power Tiller diesel flywheel),
 *   and `TrailerPivot` (Power Tiller kingpin hitch + re-parented rear trailer wheels!).
 * - Applies zero-copy r128 `computeInstancedBoundingSphere` on hydrated Pine, Broadleaf, and Rock
 *   `InstancedMesh`es so off-camera forests & rocks frustum-cull cleanly!
 */
window.MRC = window.MRC || {};

(function (MRC) {
  'use strict';

  const gltfCache = new Map();
  const inFlightLoads = new Map();
  let sharedLoader = null;

  function getLoader() {
    if (!sharedLoader && typeof THREE.GLTFLoader === 'function') {
      sharedLoader = new THREE.GLTFLoader();
    }
    return sharedLoader;
  }

  function prepMaterials(root, envBoost, bindEnvReflection) {
    root.traverse(function (c) {
      if (c.isMesh) {
        c.castShadow = true; c.receiveShadow = true;
        if (c.material && c.material.isMeshStandardMaterial) {
          const mName = (c.material.name || '').toLowerCase();
          const isVinyl = mName.indexOf('vinyl') >= 0;
          if (isVinyl) {
            c.material.transparent = true;
            c.material.opacity = 0.46;
            c.material.depthWrite = false;
          } else {
            c.material.transparent = false;
            c.material.opacity = 1.0;
            c.material.depthWrite = true;
          }
          const isGlass = mName.indexOf('glass') >= 0 || isVinyl;
          const isMetal = c.material.metalness > 0.75 && !isGlass;
          if (typeof bindEnvReflection === 'function') {
            bindEnvReflection(c.material, isGlass ? 1.65 : (isMetal ? 1.45 : (envBoost || 1.0)));
          }
        }
      }
    });
  }

  function loadCachedGLTF(url, onSuccess, onDone) {
    if (!url) {
      if (onDone) onDone();
      return;
    }
    if (gltfCache.has(url)) {
      try { onSuccess(gltfCache.get(url)); } finally {
        if (onDone) onDone();
      }
      return;
    }
    const loader = getLoader();
    if (!loader) {
      if (onDone) onDone();
      return;
    }
    let waiters = inFlightLoads.get(url);
    if (waiters) {
      waiters.push({ onSuccess: onSuccess, onDone: onDone });
      return;
    }
    waiters = [{ onSuccess: onSuccess, onDone: onDone }];
    inFlightLoads.set(url, waiters);

    loader.load(url, function (gltf) {
      gltfCache.set(url, gltf);
      inFlightLoads.delete(url);
      for (let i = 0; i < waiters.length; i++) {
        try { waiters[i].onSuccess(gltf); } finally {
          if (waiters[i].onDone) waiters[i].onDone();
        }
      }
    }, undefined, function () {
      inFlightLoads.delete(url);
      for (let i = 0; i < waiters.length; i++) {
        if (waiters[i].onDone) waiters[i].onDone();
      }
    });
  }

  function hydrateFleetVehicles(engine, MAT, fleet) {
    if (!Array.isArray(fleet) || !fleet.length) return;
    if (typeof THREE.GLTFLoader !== 'function') return;
    const { bindEnvReflection, warmUpShaders } = engine;
    const { MODEL_PATHS } = MRC.Config;

    let pending = 0;
    function onOneDone() {
      pending--;
      if (pending === 0 && typeof warmUpShaders === 'function') warmUpShaders();
    }

    fleet.forEach(function (entry) {
      const glbKey = entry && entry.schema && entry.schema.glbKey;
      if (!glbKey || !MODEL_PATHS[glbKey]) return;
      const url = MODEL_PATHS[glbKey];
      pending++;
      loadCachedGLTF(url, function (gltf) {
        if (!entry.obj || !entry.obj.modelSlot) return;
        const slot = entry.obj.modelSlot;
        while (slot.children.length > 0) slot.remove(slot.children[0]);
        const model = gltf.scene.clone(true);
        prepMaterials(model, 1.15, bindEnvReflection);

        entry.obj.lanternsNode = null;
        entry.obj.flywheelNode = null;
        entry.obj.trailerPivotNode = null;

        model.traverse(function (n) {
          if (n.name === 'Lanterns') {
            n.userData.dynamic = true;
            entry.obj.lanternsNode = n;
          } else if (n.name === 'Flywheel') {
            n.userData.dynamic = true;
            entry.obj.flywheelNode = n;
          } else if (n.name === 'TrailerPivot') {
            n.userData.dynamic = true;
            entry.obj.trailerPivotNode = n;
          }
        });

        slot.add(model);

        if (entry.obj.trailerPivotNode && entry.obj.trailerWheelKnuckles && entry.obj.trailerWheelKnuckles.length) {
          const piv = entry.obj.trailerPivotNode;
          const kp = entry.schema.kingpin || [0.1564, 0.1932, 0];
          entry.obj.trailerWheelKnuckles.forEach(function (kn) {
            if (kn.parent === piv) return;
            if (kn.parent) kn.parent.remove(kn);
            const orig = kn.userData && kn.userData.origSpec;
            const bx = orig ? orig.x : kn.position.x;
            const by = orig ? orig.y : kn.position.y;
            const bz = orig ? orig.z : kn.position.z;
            kn.position.set(bx - kp[0], by - kp[1], bz - kp[2]);
            piv.add(kn);
          });
        }
      }, onOneDone);
    });
  }

  function hydratePreviewSlot(engine, glbKey, slot) {
    if (!glbKey || !slot) return;
    const { MODEL_PATHS } = MRC.Config;
    const url = MODEL_PATHS[glbKey];
    if (!url) return;
    const bindEnvReflection = engine && engine.bindEnvReflection;
    loadCachedGLTF(url, function (gltf) {
      while (slot.children.length > 0) slot.remove(slot.children[0]);
      const model = gltf.scene.clone(true);
      prepMaterials(model, 1.15, bindEnvReflection);
      slot.add(model);
    });
  }

  function hydrateBlenderAssets(engine, MAT, fleet, festivalBlenderSlots, animatedProps) {
    if (typeof THREE.GLTFLoader !== 'function') return;
    const { scene, bindEnvReflection, warmUpShaders } = engine;
    const { mergeGroupByMaterial, createGlowPool, computeInstancedBoundingSphere } = MRC.Batcher;
    const { freezeStaticObject } = MRC.Math;
    const { MODEL_PATHS } = MRC.Config;

    hydrateFleetVehicles(engine, MAT, fleet);

    let pendingLoads = 0;
    function trackLoad(url, onLoad) {
      if (!url) return;
      pendingLoads++;
      loadCachedGLTF(url, onLoad, function () {
        pendingLoads--;
        if (pendingLoads === 0 && typeof warmUpShaders === 'function') warmUpShaders();
      });
    }

    function loadEnvGeos(url, onGeos) {
      trackLoad(url, function (gltf) {
        const geos = {};
        gltf.scene.traverse(function (c) {
          if (c.isMesh && c.geometry) {
            const g = c.geometry.clone();
            c.updateWorldMatrix(true, false);
            g.applyMatrix4(c.matrixWorld);
            geos[c.name] = g;
          }
        });
        onGeos(geos, gltf.scene);
      });
    }

    const reg = window.__blenderEnvRegistry;
    if (reg) {
      loadEnvGeos(MODEL_PATHS.pine, function (geos) {
        const gTr = geos.PineTrunk || Object.values(geos)[0];
        const gFol = geos.PineFoliage || Object.values(geos)[1];
        if (!gTr || !gFol) return;
        reg.pines.forEach(function (p) {
          p.trunk.geometry.dispose(); p.trunk.geometry = gTr;
          p.trunk.castShadow = false;
          p.foliage.geometry.dispose(); p.foliage.geometry = gFol;
          p.foliage.castShadow = true; p.foliage.receiveShadow = true;
          computeInstancedBoundingSphere(p.trunk);
          computeInstancedBoundingSphere(p.foliage);
          p.extra.forEach(function (ex) { scene.remove(ex); });
        });
      });

      loadEnvGeos(MODEL_PATHS.broadleaf, function (geos) {
        const gTr = geos.LeafTrunk || Object.values(geos)[0];
        const gCan = geos.LeafCanopy || Object.values(geos)[1];
        if (!gTr || !gCan) return;
        reg.broadleaf.forEach(function (b) {
          b.trunk.geometry.dispose(); b.trunk.geometry = gTr;
          b.trunk.castShadow = false;
          computeInstancedBoundingSphere(b.trunk);
          scene.remove(b.crown);
          const newCan = new THREE.InstancedMesh(gCan, b.mat, b.list.length);
          newCan.castShadow = true; newCan.receiveShadow = true;
          const d = new THREE.Object3D();
          for (let i = 0; i < b.list.length; i++) {
            const it = b.list[i];
            d.position.set(it.x, it.y - 0.15, it.z); d.scale.setScalar(it.s);
            d.rotation.set(0, (i * 2.1) % 6.28, 0); d.updateMatrix();
            newCan.setMatrixAt(i, d.matrix);
          }
          newCan.instanceMatrix.needsUpdate = true;
          newCan.matrixAutoUpdate = false; newCan.updateMatrix();
          computeInstancedBoundingSphere(newCan);
          scene.add(newCan);
        });
      });

      loadEnvGeos(MODEL_PATHS.rock, function (geos) {
        const gRock = geos.MountainRock || Object.values(geos)[0];
        if (!gRock) return;
        reg.rocks.forEach(function (r) {
          r.mesh.geometry.dispose();
          r.mesh.geometry = gRock;
          r.mesh.castShadow = false;
          computeInstancedBoundingSphere(r.mesh);
        });
      });

      ['horse', 'cow', 'sheep'].forEach(function (species) {
        trackLoad(MODEL_PATHS[species], function (gltf) {
          prepMaterials(gltf.scene, 0.55, bindEnvReflection);
          reg.animals.forEach(function (a) {
            if (a.type !== species) return;
            const ag = a.group;
            while (ag.children.length > 0) ag.remove(ag.children[0]);
            const clone = gltf.scene.clone(true);
            ag.add(clone);
            let headNode = null, tailNode = null;
            clone.traverse(function (n) {
              if (n.name === 'AnimalHead') headNode = n;
              else if (n.name === 'AnimalTail') tailNode = n;
            });
            if (headNode) a.animRec.head = headNode;
            if (tailNode) a.animRec.tail = tailNode;
            mergeGroupByMaterial(clone, function (n) {
              return n === headNode || (headNode && n.parent === headNode) || n === tailNode || (tailNode && n.parent === tailNode);
            }, bindEnvReflection);
            a.animRec.body = clone;
          });
        });
      });
    }

    if (animatedProps) {
      if (animatedProps.train && MODEL_PATHS.train) {
        trackLoad(MODEL_PATHS.train, function (gltf) {
          while (animatedProps.train.children.length > 0) animatedProps.train.remove(animatedProps.train.children[0]);
          const m = gltf.scene.clone(true);
          prepMaterials(m, 0.95, bindEnvReflection);
          animatedProps.train.add(m);
          [-9.6, 9.6].forEach(function (lx) {
            const hlGlow = createGlowPool(0xFFF0C2, 3.8, 1.8, false);
            hlGlow.position.set(lx, 0.04, 0);
            animatedProps.train.add(hlGlow);
          });
        });
      }

      if (animatedProps.heliSlot && MODEL_PATHS.helicopter) {
        trackLoad(MODEL_PATHS.helicopter, function (gltf) {
          while (animatedProps.heliSlot.children.length > 0) animatedProps.heliSlot.remove(animatedProps.heliSlot.children[0]);
          const m = gltf.scene.clone(true);
          prepMaterials(m, 1.25, bindEnvReflection);
          let mainR = null, tailR = null;
          m.traverse(function (n) {
            if (n.name === 'MainRotor') mainR = n;
            else if (n.name === 'TailRotor') tailR = n;
          });
          const blurTex = MRC.Registry.getProceduralTex('rotor_blur_disc', 128, 128, function (ctx, S) {
            const g = ctx.createRadialGradient(S / 2, S / 2, 4, S / 2, S / 2, S / 2);
            g.addColorStop(0.0, 'rgba(30,34,40,0.0)');
            g.addColorStop(0.25, 'rgba(180,190,205,0.16)');
            g.addColorStop(0.82, 'rgba(200,210,220,0.22)');
            g.addColorStop(0.95, 'rgba(240,195,40,0.30)');
            g.addColorStop(1.0, 'rgba(255,255,255,0.0)');
            ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
          }, 1, 1, false, true);
          const blurMat = new THREE.MeshBasicMaterial({ map: blurTex, transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide });
          if (mainR) {
            const mainDisc = new THREE.Mesh(MRC.Registry.planeGeo(6.4, 6.4, true), blurMat);
            mainDisc.position.y = 0.02;
            mainR.add(mainDisc);
            animatedProps.heliRotor = mainR;
          }
          if (tailR) {
            const tailDisc = new THREE.Mesh(MRC.Registry.planeGeo(1.35, 1.35, false), blurMat);
            tailDisc.position.z = 0.02;
            tailR.add(tailDisc);
            animatedProps.heliTailRotor = tailR;
          }
          animatedProps.heliSlot.add(m);
        });
      }

      if (animatedProps.combineSlot && MODEL_PATHS.combine) {
        trackLoad(MODEL_PATHS.combine, function (gltf) {
          while (animatedProps.combineSlot.children.length > 0) animatedProps.combineSlot.remove(animatedProps.combineSlot.children[0]);
          const m = gltf.scene.clone(true);
          prepMaterials(m, 1.0, bindEnvReflection);
          let reel = null;
          m.traverse(function (n) { if (n.name === 'HeaderReel') reel = n; });
          animatedProps.combineSlot.add(m);
          if (reel) animatedProps.combineReel = reel;
        });
      }

      if (animatedProps.tractorSlot && MODEL_PATHS.tractor) {
        trackLoad(MODEL_PATHS.tractor, function (gltf) {
          while (animatedProps.tractorSlot.children.length > 0) animatedProps.tractorSlot.remove(animatedProps.tractorSlot.children[0]);
          const m = gltf.scene.clone(true);
          prepMaterials(m, 0.95, bindEnvReflection);
          animatedProps.tractorSlot.add(m);
          freezeStaticObject(animatedProps.tractorSlot);
        });
      }
    }

    if (festivalBlenderSlots && festivalBlenderSlots.eventStage && MODEL_PATHS.eventTruck) {
      trackLoad(MODEL_PATHS.eventTruck, function (gltf) {
        const m = gltf.scene.clone(true);
        prepMaterials(m, 1.05, bindEnvReflection);
        festivalBlenderSlots.eventStage.add(m);
        mergeGroupByMaterial(festivalBlenderSlots.eventStage, function (c) { return c.userData && c.userData.dynamic; }, bindEnvReflection);
        freezeStaticObject(festivalBlenderSlots.eventStage);
      });
    }

    if (festivalBlenderSlots && festivalBlenderSlots.foodTrucks && festivalBlenderSlots.foodTrucks.length && MODEL_PATHS.truck) {
      trackLoad(MODEL_PATHS.truck, function (gltf) {
        festivalBlenderSlots.foodTrucks.forEach(function (slot) {
          const clone = gltf.scene.clone(true);
          clone.traverse(function (c) {
            if (c.isMesh) {
              c.castShadow = true; c.receiveShadow = true;
              if (c.material && c.material.isMeshStandardMaterial) {
                const mat = c.material.clone();
                mat.transparent = false; mat.opacity = 1.0;
                if (mat.name.indexOf('TruckWhite') >= 0) mat.color.setHex(slot.color);
                bindEnvReflection(mat, mat.metalness > 0.7 ? 1.45 : 1.05);
                c.material = mat;
              }
            }
          });
          slot.holder.add(clone);
          mergeGroupByMaterial(slot.holder, null, bindEnvReflection);
          freezeStaticObject(slot.holder);
        });
      });
    }

    if (festivalBlenderSlots && festivalBlenderSlots.caravans && festivalBlenderSlots.caravans.length && MODEL_PATHS.caravan) {
      trackLoad(MODEL_PATHS.caravan, function (gltf) {
        festivalBlenderSlots.caravans.forEach(function (slot) {
          const clone = gltf.scene.clone(true);
          clone.traverse(function (c) {
            if (c.isMesh) {
              c.castShadow = true; c.receiveShadow = true;
              if (c.material && c.material.isMeshStandardMaterial) {
                const mat = c.material.clone();
                mat.transparent = false; mat.opacity = 1.0;
                if (mat.name.indexOf('CaravanStripe') >= 0) mat.color.setHex(slot.stripe);
                bindEnvReflection(mat, mat.metalness > 0.7 ? 1.45 : 1.1);
                c.material = mat;
              }
            }
          });
          slot.holder.add(clone);
          mergeGroupByMaterial(slot.holder, null, bindEnvReflection);
          freezeStaticObject(slot.holder);
        });
      });
    }
  }

  MRC.AssetLoader = {
    hydrateBlenderAssets,
    hydrateFleetVehicles,
    hydratePreviewSlot
  };
})(window.MRC);
