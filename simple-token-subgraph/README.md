# SimpleToken Subgraph for Wanchain Testnet

这是一个追踪 SimpleToken 合约 Transfer 事件的 Subgraph 项目。

## 前置要求

```bash
npm install -g @graphprotocol/graph-cli
```

## 配置

1. 在 `subgraph.yaml` 中修改合约地址和起始区块号
2. 确保 Wanchain Testnet RPC 可访问

## 部署步骤

### 1. 安装依赖
```bash
npm install
```

### 2. 生成代码
```bash
npm run codegen
```

### 3. 构建
```bash
npm run build
```

### 4. 部署到本地 Graph Node
```bash
# 首先创建 subgraph
npm run create-local

# 然后部署
npm run deploy-local
```

### 5. 部署到 Subgraph Studio
```bash
npm run deploy-studio
```

## GraphQL 查询示例

### 查询最近的转账
```graphql
{
  transfers(first: 10, orderBy: timestamp, orderDirection: desc) {
    id
    from
    to
    value
    timestamp
    blockNumber
    transactionHash
  }
}
```

### 查询特定地址信息
```graphql
{
  tokenHolder(id: "0x...") {
    id
    balance
    transferCount
    firstTransferTimestamp
    lastTransferTimestamp
  }
}
```

### 查询余额 Top 10
```graphql
{
  tokenHolders(
    first: 10, 
    orderBy: balance, 
    orderDirection: desc,
    where: { balance_gt: "0" }
  ) {
    id
    balance
    transferCount
  }
}
```

### 查询全局统计
```graphql
{
  transferStats(id: "global") {
    totalTransfers
    totalVolume
    uniqueHolders
  }
}
```

## 合约地址

- SimpleToken: 0x99ffc9F4AdBBB0E292d6A2EF9f56E3c3196226F3
- Network: Wanchain Testnet
- Start Block: 40064648

## 网络信息

- RPC: https://gwan-ssl.wandevs.org:46891
- Chain ID: 999
- Explorer: https://testnet.wanscan.org
