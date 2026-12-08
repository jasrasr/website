(() => {
  const context = document.modelContext ?? navigator.modelContext;
  if (typeof context?.registerTool !== 'function') return;

  const schema = JSON.parse(document.getElementById('jasr-schema').textContent);
  const catalog = schema['@graph'].find((node) => node['@type'] === 'ItemList');
  const projects = catalog.itemListElement.map(({ item }) => ({
    name: item.name,
    description: item.description,
    url: item.url,
  }));

  context.registerTool({
    name: 'list_public_projects',
    description: 'List the featured public projects on jasr.me with their descriptions and canonical URLs.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    execute: async () => ({ content: [{ type: 'text', text: JSON.stringify({ projects }) }] }),
    annotations: { readOnlyHint: true },
  });
})();
