const SchemaGraph = (() => {
  let svg = null;
  let simulation = null;

  function init() {
    const container = document.getElementById('schemaGraph');
    const width = container.clientWidth;
    const height = container.clientHeight || 240;

    svg = d3.select('#schemaGraph').append('svg')
      .attr('width', '100%')
      .attr('height', height)
      .style('background', 'transparent');

    svg.append('defs').append('marker')
      .attr('id', 'arrowhead')
      .attr('viewBox', '-0 -5 10 10')
      .attr('refX', 20)
      .attr('markerWidth', 6)
      .attr('markerHeight', 6)
      .attr('orient', 'auto')
      .append('path')
        .attr('d', 'M 0,-5 L 10,0 L 0,5')
        .attr('fill', '#2a3040');
  }

  function render(schema) {
    if (!svg) init();
    svg.selectAll('*:not(defs)').remove();

    const databases = schema.databases || {};
    const nodes = [];
    const links = [];
    const nodeMap = {};

    // Build nodes and links from schema
    for (const [dbName, dbData] of Object.entries(databases)) {
      for (const [tableName, tableData] of Object.entries(dbData.tables)) {
        const nodeId = `${dbName}.${tableName}`;
        const node = { id: nodeId, label: tableName, columns: tableData.columns };
        nodes.push(node);
        nodeMap[nodeId] = node;

        for (const fk of tableData.foreign_keys) {
          links.push({
            source: nodeId,
            target: `${dbName}.${fk.references_table}`,
            label: `${fk.column} → ${fk.references_column}`
          });
        }
      }
    }

    const width = svg.node().parentElement.clientWidth;
    const height = svg.node().parentElement.clientHeight || 240;

    simulation = d3.forceSimulation(nodes)
      .force('link', d3.forceLink(links).id(d => d.id).distance(100))
      .force('charge', d3.forceManyBody().strength(-200))
      .force('center', d3.forceCenter(width / 2, height / 2));

    const link = svg.append('g').selectAll('line')
      .data(links).enter().append('line')
        .attr('stroke', '#2a3040')
        .attr('stroke-width', 1.5)
        .attr('marker-end', 'url(#arrowhead)');

    const node = svg.append('g').selectAll('g')
      .data(nodes).enter().append('g')
        .call(d3.drag()
          .on('start', (e, d) => { if (!e.active) simulation.alphaTarget(0.3).restart(); d.fx = d.x; d.fy = d.y; })
          .on('drag', (e, d) => { d.fx = e.x; d.fy = e.y; })
          .on('end', (e, d) => { if (!e.active) simulation.alphaTarget(0); d.fx = null; d.fy = null; })
        )
        .on('click', (e, d) => {
          const tableName = d.label;
          loadTablePreview(tableName);
        })
        .style('cursor', 'pointer');

    node.append('rect')
      .attr('width', 100).attr('height', 28)
      .attr('x', -50).attr('y', -14)
      .attr('rx', 5)
      .attr('fill', '#1a1f2b')
      .attr('stroke', '#00d4ff')
      .attr('stroke-width', 1);

    node.append('text')
      .text(d => d.label)
      .attr('text-anchor', 'middle')
      .attr('dominant-baseline', 'middle')
      .attr('fill', '#e2e8f0')
      .style('font-size', '10px')
      .style('font-family', 'monospace');

    simulation.on('tick', () => {
      link
        .attr('x1', d => d.source.x).attr('y1', d => d.source.y)
        .attr('x2', d => d.target.x).attr('y2', d => d.target.y);
      node.attr('transform', d => `translate(${d.x},${d.y})`);
    });

    // Populate table list
    populateTableList(nodes);
  }

  function populateTableList(nodes) {
    const list = document.getElementById('tableList');
    list.innerHTML = nodes.map(n => `
      <div class="table-item" onclick="loadTablePreview('${n.label}')">
        <span class="table-icon">▶</span>
        <span>${n.label}</span>
        <span style="color:var(--text-dim);margin-left:auto;font-size:10px">${n.columns.length} cols</span>
      </div>
    `).join('');
  }

  async function loadTablePreview(tableName) {
    try {
      const res = await fetch(`/api/schema/table/${tableName}?limit=50`);
      const data = await res.json();
      Results.render(data.columns, data.rows, { preview: tableName });
      switchTab('results');
    } catch (e) {
      WS.log(`Failed to load preview for ${tableName}`, 'error');
    }
  }

  return { render };
})();