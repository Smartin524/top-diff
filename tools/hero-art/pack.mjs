import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { prune, resample } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import { createRequire } from 'node:module';
import { resolve, join } from 'node:path';
import fs from 'node:fs';
import { gzipSync } from 'node:zlib';

if (!process.argv[2])
  throw Error('Usage: node pack.mjs <directory of source GLBs and Basis transcoder>');
const sourceDir = resolve(process.argv[2]);
const basisInit = createRequire(import.meta.url)(join(sourceDir, 'basis.cjs'));
const basis = await basisInit({
  wasmBinary: fs.readFileSync(join(sourceDir, 'basis_transcoder.wasm'))
});
basis.initializeBasis();
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const sets = {
  Aatrox: [
    'blade',
    'Sheathe_Idle Sheathe_Run_Slow Sheathe idle_in_Base Idle1 Run_Base Passive_Attack Attack2 Attack3 BlockCountToIdle aatrox_ground_q2 Poppy_R_Mis_Atomic Spell3 Spell4 Q1_Ult Q2_Ult Q3_Ult Run_Ult Idle_Ult_Base Attack1_Ult Attack2_Ult Recall_Default Death Stunned'
  ],
  Garen: [
    'garen',
    'Idle1_Base Run_Base Run_Spell1 Spell1 Spell3_0 Spell4_Base Attack1 Attack2 Crit Recall_Base Death'
  ],
  Jax: [
    'wm',
    'Idle1_Base Run_Base Attack_1.anm Attack_2.anm Spell1 Spell2 Spell3_Idle Spell3_Run Spell3_B_Idle.anm Spell4 Crit Recall Death Stunned'
  ],
  Darius: [
    'bleed',
    'Idle1 Run Attack1 Attack2 Spell1 Spell2 Spell2_Idle Spell2_Run Spell3 Spell4 Crit Recall Death'
  ],
  Renekton: [
    'rage',
    'Idle1 Run Attack1 Attack2 Crit Spell1 Spell2 Spell2U Spell3 Spell4 Channel_Wndup Channel Death'
  ],
  Mordekaiser: [
    'iron',
    'Idle.anm Battle_Idle Walk AutoAttack1.anm Attack2 Spell1 Spell2_Intro.anm Spell2_Consume_Shield.anm Spell2_Idle Spell2_Walk Spell3_Cast.anm Spell4 recall.anm Death'
  ],
  Fiora: [
    'duel',
    'Fiora_Idle1.anm RunWalk Attack1 Attack2 Crit Spell1 Spell1_Attack Spell2 Channel_Wndup Channel Death'
  ],
  Sett: [
    'sett',
    'Idle_Base IdleReady Run_Base Run_Haste Attack1_Start Attack2_Start Attack1_Hit Attack2_Hit Spell1_A Spell1_B Sett_spell2.anm Spell2_Strong Spell3_Both Spell4_Grab Spell4_Dash Spell4_PowerBomb Recall Death'
  ],
  Tryndamere: ['tryn', 'Idle1 Run Attack1 Attack2 Crit Spell1 Spell2 Spell3 Spell4 Recall Death']
};
for (const [hero, [id, names]] of Object.entries(sets)) {
  const doc = await io.read(join(sourceDir, hero + '.source.glb')),
    root = doc.getRoot(),
    keep = new Set(names.split(' '));
  for (const name of keep)
    if (!root.listAnimations().some((a) => a.getName() === name)) throw Error(hero + ' ' + name);
  for (const anim of root.listAnimations()) if (!keep.has(anim.getName())) anim.dispose();
  for (const n of root.listNodes()) n.setExtras({});
  for (const mesh of root.listMeshes())
    for (const p of mesh.listPrimitives()) {
      const mat = p.getMaterial();
      if (!mat.getExtras().visible && !['Wings', 'Crown'].includes(mat.getName())) p.dispose();
    }
  await doc.transform(
    resample({ tolerance: 0.00015, cleanup: false }),
    prune({ keepLeaves: true })
  );
  for (const tex of root.listTextures()) {
    const file = new basis.KTX2File(tex.getImage());
    try {
      const w = file.getWidth(),
        h = file.getHeight();
      if (!file.startTranscoding()) throw Error(hero + ' KTX');
      const rgba = new Uint8Array(file.getImageTranscodedSizeInBytes(0, 0, 0, 13));
      if (!file.transcodeImage(rgba, 0, 0, 0, 13, 0, -1, -1)) throw Error(hero + ' RGBA');
      let img = sharp(rgba, { raw: { width: w, height: h, channels: 4 } }).resize({
        width: 512,
        height: 512,
        fit: 'inside',
        withoutEnlargement: true
      });
      const alpha =
        file.getHasAlpha() &&
        root
          .listMaterials()
          .some((m) => m.getBaseColorTexture() === tex && m.getAlphaMode() !== 'OPAQUE');
      tex
        .setImage(
          await (
            alpha
              ? img.png({ palette: true, quality: 95 })
              : img.removeAlpha().jpeg({ quality: 88 })
          ).toBuffer()
        )
        .setMimeType(alpha ? 'image/png' : 'image/jpeg');
    } finally {
      file.close();
      file.delete();
    }
  }
  for (const ext of root.listExtensionsUsed())
    if (['EXT_meshopt_compression', 'KHR_texture_basisu'].includes(ext.extensionName))
      ext.dispose();
  doc
    .createExtension(EXTMeshoptCompression)
    .setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  const glb = await io.writeBinary(doc);
  const packed = gzipSync(glb, { level: 9 }).toString('base64');
  fs.writeFileSync(
    new URL('../../art/clips/' + id + '.js', import.meta.url),
    `HeroAssets.set('${id}', '${packed}');\n`
  );
  console.log(hero, keep.size, glb.length, packed.length);
}
