// Tolerar somente a parcela fraca do céu noturno. Sob cobertura fechada exigir zero.
export function dark(d,at){
    const light=d.getLightLevel(at);
    return light===0 || (light<=4 && d.getSkyLightLevel?.(at)>=light);
}
