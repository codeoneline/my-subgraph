import { Transfer as TransferEvent } from "../generated/SimpleToken/SimpleToken"
import { Transfer, TokenHolder, TransferStats } from "../generated/schema"
import { BigInt, Address } from "@graphprotocol/graph-ts"

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000"
const STATS_ID = "global"

export function handleTransfer(event: TransferEvent): void {
  // 创建 Transfer 实体
  let transferId = event.transaction.hash.toHex() + "-" + event.logIndex.toString()
  let transfer = new Transfer(transferId)
  
  transfer.from = event.params.from
  transfer.to = event.params.to
  transfer.value = event.params.value
  transfer.timestamp = event.block.timestamp
  transfer.blockNumber = event.block.number
  transfer.transactionHash = event.transaction.hash
  
  transfer.save()

  // 更新发送方 (排除铸币)
  if (event.params.from.toHexString() != ZERO_ADDRESS) {
    updateTokenHolder(
      event.params.from, 
      event.params.value, 
      false,
      event.block.timestamp
    )
  }
  
  // 更新接收方 (排除销毁)
  if (event.params.to.toHexString() != ZERO_ADDRESS) {
    updateTokenHolder(
      event.params.to, 
      event.params.value, 
      true,
      event.block.timestamp
    )
  }

  // 更新全局统计
  updateStats(event.params.from, event.params.to, event.params.value)
}

function updateTokenHolder(
  address: Address, 
  value: BigInt, 
  isReceiving: boolean,
  timestamp: BigInt
): void {
  let holderId = address.toHex()
  let holder = TokenHolder.load(holderId)
  
  if (holder == null) {
    holder = new TokenHolder(holderId)
    holder.balance = BigInt.fromI32(0)
    holder.transferCount = BigInt.fromI32(0)
    holder.firstTransferTimestamp = timestamp
    holder.lastTransferTimestamp = timestamp
  }
  
  // 更新余额
  if (isReceiving) {
    holder.balance = holder.balance.plus(value)
  } else {
    holder.balance = holder.balance.minus(value)
  }
  
  // 更新转账次数
  holder.transferCount = holder.transferCount.plus(BigInt.fromI32(1))
  holder.lastTransferTimestamp = timestamp
  
  holder.save()
}

function updateStats(from: Address, to: Address, value: BigInt): void {
  let stats = TransferStats.load(STATS_ID)
  
  if (stats == null) {
    stats = new TransferStats(STATS_ID)
    stats.totalTransfers = BigInt.fromI32(0)
    stats.totalVolume = BigInt.fromI32(0)
    stats.uniqueHolders = BigInt.fromI32(0)
  }
  
  stats.totalTransfers = stats.totalTransfers.plus(BigInt.fromI32(1))
  stats.totalVolume = stats.totalVolume.plus(value)
  
  // 计算唯一持有者数量（简化版本）
  // 实际应用中可能需要更复杂的逻辑
  if (from.toHexString() != ZERO_ADDRESS) {
    let holder = TokenHolder.load(from.toHex())
    if (holder != null && holder.balance.equals(BigInt.fromI32(0))) {
      stats.uniqueHolders = stats.uniqueHolders.minus(BigInt.fromI32(1))
    }
  }
  
  if (to.toHexString() != ZERO_ADDRESS) {
    let holder = TokenHolder.load(to.toHex())
    if (holder != null && holder.transferCount.equals(BigInt.fromI32(1))) {
      stats.uniqueHolders = stats.uniqueHolders.plus(BigInt.fromI32(1))
    }
  }
  
  stats.save()
}