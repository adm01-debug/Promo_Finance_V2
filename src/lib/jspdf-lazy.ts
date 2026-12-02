// E-072: jspdf + jspdf-autotable (~430 kB) carregados só no clique de exportar.
// Os exportadores chamam `await carregarJsPDF()` dentro do handler em vez de
// importar as libs no topo do módulo (o que as levava ao grafo estático das
// páginas que exibem o botão).
export async function carregarJsPDF() {
  const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  return { jsPDF, autoTable };
}
