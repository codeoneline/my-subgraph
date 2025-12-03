#!/bin/bash
echo "创建 docker-compose.yml..."
cat > docker-compose.yml << 'COMPOSE'
version: '3'
services:
  postgres:
    image: postgres:14
    ports:
      - '5432:5432'
    command: ["postgres", "-cshared_preload_libraries=pg_stat_statements"]
    environment:
      POSTGRES_USER: graph-node
      POSTGRES_PASSWORD: let-me-in
      POSTGRES_DB: graph-node
    volumes:
      - ./data/postgres:/var/lib/postgresql/data

  ipfs:
    image: ipfs/kubo:v0.14.0
    ports:
      - '5001:5001'
    volumes:
      - ./data/ipfs:/data/ipfs

  graph-node:
    image: graphprotocol/graph-node:v0.34.1
    ports:
      - '8000:8000'
      - '8001:8001'
      - '8020:8020'
      - '8030:8030'
      - '8040:8040'
    depends_on:
      - ipfs
      - postgres
    environment:
      postgres_host: postgres
      postgres_user: graph-node
      postgres_pass: let-me-in
      postgres_db: graph-node
      ipfs: 'ipfs:5001'
      ethereum: 'wanchain-testnet:https://gwan-ssl.wandevs.org:46891'
      GRAPH_LOG: info
COMPOSE

echo "✅ docker-compose.yml 创建成功！"
echo "现在运行: docker-compose up -d"
