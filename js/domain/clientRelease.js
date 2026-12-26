(function(global){
  const root=global.PogoDomain=global.PogoDomain||{};
  const RELEASE_ID='2026-12-26.200';
  const TRAINER_DISCOVERY_API=Object.freeze(['fold','trainerSuggestions','bestTrainerSuggestion']);

  // Only the Pages deployment marker identifies the release being served.
  // Error bodies, partial manifests and arbitrary proxy ETags are inconclusive.
  function deploymentRelease(manifest){
    const id=manifest?.release_id;
    return manifest?.schema_version===2&&typeof id==='string'&&/^\d{4}-\d{2}-\d{2}\.\d+$/.test(id)&&
      manifest.release_tag==='release-'+id&&typeof manifest.source_sha==='string'&&/^[a-f0-9]{40}$/.test(manifest.source_sha)&&
      typeof manifest.artifact_digest==='string'&&/^[a-f0-9]{64}$/.test(manifest.artifact_digest)?id:null;
  }

  function trainerSearchControlState(domain){
    const missing=TRAINER_DISCOVERY_API.filter(name=>typeof domain?.[name]!=='function');
    return Object.freeze({
      compatible:missing.length===0,
      searchDisabled:missing.length>0,
      reloadRequired:missing.length>0,
      statusKey:missing.length?'app.updateRequired':'',
      code:missing.length?'client/reload-required':'ok',
      missing:Object.freeze(missing)
    });
  }

  root.clientRelease=Object.freeze({RELEASE_ID,TRAINER_DISCOVERY_API,deploymentRelease,trainerSearchControlState});
})(window);
