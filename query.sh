curl http://localhost:8000/subgraphs/name/simple-token-transfers \
  -X POST \
  -H "Content-Type: application/json" \
  -d '{"query": "{ _meta { block { number } } }"}'