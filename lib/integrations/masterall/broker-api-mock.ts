import type { BrokerPage, BrokerRecord, ListBrokersOptions } from './broker-api'

export const MOCK_BROKERS: BrokerRecord[] = [
  { brokerCode: 'BRK001', brokerName: 'ABC Securities Pvt Ltd' },
  { brokerCode: 'BRK002', brokerName: 'XYZ Financial Services' },
  { brokerCode: 'BRK003', brokerName: 'Bombay Capital Markets Ltd' },
  { brokerCode: 'BRK004', brokerName: 'Delhi Brokerage Services' },
  { brokerCode: 'BRK005', brokerName: 'Pan-India Insurance Brokers' },
  { brokerCode: 'BRK006', brokerName: 'Coastal Investments Ltd' },
  { brokerCode: 'BRK007', brokerName: 'Northern Brokerage House' },
]

export async function mockListBrokers(opts: ListBrokersOptions = {}): Promise<BrokerPage> {
  await new Promise((resolve) => setTimeout(resolve, 50))

  const pageNumber = opts.pageNumber && opts.pageNumber > 0 ? opts.pageNumber : 1
  const pageListCount = opts.pageListCount && opts.pageListCount > 0 ? opts.pageListCount : 50
  const filter = opts.brokerName?.trim().toLowerCase()

  const filtered = filter
    ? MOCK_BROKERS.filter((b) => b.brokerName.toLowerCase().includes(filter))
    : MOCK_BROKERS

  const totalRecord = filtered.length
  const totalPage = totalRecord === 0 ? 1 : Math.ceil(totalRecord / pageListCount)
  const start = (pageNumber - 1) * pageListCount
  const data = filtered.slice(start, start + pageListCount)

  return { data, pageNumber, totalPage, totalRecord }
}
