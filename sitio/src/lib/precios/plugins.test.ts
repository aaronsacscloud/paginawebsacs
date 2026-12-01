// Contrato de los PRECIOS DE PLUGINS (orden del dueño, 30-nov-2026).
// Los números de aquí son los que dio el dueño: si una prueba falla, el precio
// que ve el cliente cambió sin que nadie lo decidiera.
import assert from 'node:assert';
import { AXO_EXTRAS, precioMasIva, pesosExactos, totalConIva, PRECIOS_CATALOGO, precioStaff, detalleStaff, montoPlugin, aplicaPreciosPlugins, precioAxo, conIva, STAFF_PRECIO, MCP_PRECIO } from './plugins.ts';

let n = 0;
const t = (nombre: string, fn: () => void) => { fn(); n++; console.log('  ✓', nombre); };

t('Staff: 10 usuarios = $700 al mes o $5,460 al año', () => {
  const c = precioStaff(10);
  assert.equal(c.mensual, 700);
  assert.equal(c.anual, 5460);
  assert.equal(c.ahorroAnual, 8400 - 5460);
});

t('Staff: 25 usuarios = $1,750 al mes o $13,650 al año', () => {
  const c = precioStaff(25);
  assert.equal(c.mensual, 1750);
  assert.equal(c.anual, 13650);
});

t('Staff: menos de 10 se cobran 10 (y 0 o basura también)', () => {
  for (const u of [0, 1, 7, 9.9, -3, NaN]) {
    const c = precioStaff(u as number);
    assert.equal(c.usuariosCobrados, 10, String(u));
    assert.equal(c.mensual, 700, String(u));
  }
});

t('Staff: anual = 12 × 70 × usuarios × 0.65', () => {
  for (const u of [10, 11, 13, 40, 76, 120]) assert.equal(precioStaff(u).anual, Math.round(12 * 70 * u * 0.65));
});

t('Staff: el detalle para la cotización dice el mínimo', () => {
  assert.match(detalleStaff(6, 'mensual'), /10 usuarios × \$70 al mes \(se cobran 10, el mínimo\)/);
  assert.match(detalleStaff(25, 'anual'), /25 usuarios × \$70 al mes \(mínimo 10\).*35% de descuento/);
});

t('montoPlugin: Staff por usuarios, MCP anual fijo, lo demás sin precio', () => {
  assert.equal(montoPlugin(STAFF_PRECIO.slug, 'mensual', 25), 1750);
  assert.equal(montoPlugin(STAFF_PRECIO.slug, 'anual', 25), 13650);
  assert.equal(montoPlugin(MCP_PRECIO.slug, 'anual'), 14900);
  assert.equal(montoPlugin(MCP_PRECIO.slug, 'mensual'), null);
  assert.equal(montoPlugin('plugin_administracion', 'anual'), null);
});

t('catálogo del CRM: pisa Staff, agrega MCP y deja intactos los demás', () => {
  const filas = [
    { id: '1', slug: 'plugin_staff', nombre: 'Plugin Staff', precio_mensual: null, precio_anual: null, a_la_medida: true, modalidades: ['mensual', 'anual', 'vitalicio'] },
    { id: '2', slug: 'plugin_vip', nombre: 'Plugin VIP', precio_mensual: null, precio_anual: null, a_la_medida: true },
  ];
  const out = aplicaPreciosPlugins(filas);
  const staff = out.find((f) => f.slug === 'plugin_staff')!;
  assert.equal(staff.id, '1');
  assert.equal(staff.precio_mensual, 700);
  assert.equal(staff.precio_anual, 5460);
  assert.deepEqual(staff.modalidades, ['mensual', 'anual']);
  assert.equal(staff.a_la_medida, false);
  assert.deepEqual(out.find((f) => f.slug === 'plugin_vip'), filas[1]);
  const mcp = out.find((f) => f.slug === 'plugin_mcp')!;
  assert.equal(mcp.precio_anual, 14900);
  assert.equal(aplicaPreciosPlugins(filas, false).some((f) => f.slug === 'plugin_mcp'), false);
});

t('AXO: anual con 20 %, equivale y ahorro como la presentación', () => {
  const esperado: Record<string, [number, number, number]> = {
    axo_starter: [14400, 1200, 3600],
    axo_pro: [28800, 2400, 7200],
    axo_super_power: [100800, 8400, 25200],
    axo_super_power_20x: [182400, 15200, 45600],
    axo_corporativo_50x: [441600, 36800, 110400],
  };
  for (const [id, [anual, eq, ahorro]] of Object.entries(esperado)) {
    const p = precioAxo(id)!;
    assert.deepEqual([p.anual, p.equivaleMes, p.ahorroAnual], [anual, eq, ahorro], id);
  }
  assert.equal(conIva(14400), 16704);
  assert.equal(conIva(441600), 512256);
});

t('AXO: extras por uso (fotos $3 y $5, usuario extra $1,500, voz $10 por llamada)', () => {
  const m = Object.fromEntries(AXO_EXTRAS.map((e) => [e.id, e.precio]));
  assert.deepEqual(m, { usuario_extra: 1500, foto_alta: 3, foto_super_alta: 5, voz: 10 });
});

t('IVA: todo es + IVA y se enseña el total con IVA, al centavo', () => {
  assert.equal(conIva(700), 812);
  assert.equal(conIva(5460), 6333.6);
  assert.equal(conIva(14900), 17284);
  assert.equal(conIva(3), 3.48);
  assert.equal(pesosExactos(6333.6), '$6,333.60');
  assert.equal(pesosExactos(812), '$812');
  assert.equal(totalConIva(5460), '$6,333.60 con IVA');
  assert.equal(precioMasIva(700, 'al mes'), '$700 + IVA al mes ($812 con IVA)');
  assert.equal(precioMasIva(5460, 'al año'), '$5,460 + IVA al año ($6,333.60 con IVA)');
  assert.equal(precioMasIva(14900, 'al año'), '$14,900 + IVA al año ($17,284 con IVA)');
});

t('IVA: el detalle y el catálogo del CRM lo dicen', () => {
  assert.match(detalleStaff(10, 'mensual'), /\$700 \+ IVA al mes \(\$812 con IVA\)/);
  assert.match(detalleStaff(10, 'anual'), /\$5,460 \+ IVA al año \(\$6,333\.60 con IVA\)/);
  assert.match(PRECIOS_CATALOGO.plugin_mcp.etiqueta, /\$14,900 \+ IVA al año \(\$17,284 con IVA\)/);
  assert.match(PRECIOS_CATALOGO.plugin_staff.etiqueta, /\$70 \+ IVA por usuario al mes \(\$81\.20 con IVA\)/);
});

console.log(`precios de plugins: ${n} pruebas`);
