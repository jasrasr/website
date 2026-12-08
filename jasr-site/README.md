# jasr.me homepage and agent discovery

The live homepage and YOURLS rewrite rules are in the Hostinger document root. The Git webhook syncs this repository to /github/, so it takes a separate, targeted deployment to publish changes at https://jasr.me/.

## Maintenance

- Maintain the visible homepage and short links in index.html. The Markdown homepage reads its project cards and short-link table.
- Maintain indexable public URLs in jasr-site-data.php. The sitemap, llms.txt, structured data, and read-only project tools use that catalogue.
- Review the current document-root files and their Git versions before each release. Keep a backup outside public_html. Publish index.html, robots.txt, jasr-discovery.php, jasr-mcp.php, jasr-site-data.php, and jasr-webmcp.js into the document root, then publish .htaccess to activate the routes.
- Confirm that ordinary requests to / return HTML and requests with an Accept header of text/markdown return Markdown. Verify /sitemap.xml, /llms.txt, /about, /terms, both server cards, and a tools/call request to /mcp. Check a known YOURLS link such as /contact afterward.

The public MCP endpoint speaks Streamable HTTP. The well-known compatibility card is at /.well-known/mcp/server-card.json. The AI Catalog at /.well-known/ai-catalog.json points to /mcp/server-card for current Server Card clients.
