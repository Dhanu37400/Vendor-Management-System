import { z } from 'zod'
import { callMasterAll } from './kotak-masterall'
import { mockListBrokers } from './broker-api-mock'

const USE_MOCK_BROKER_API =
  process.env.NODE_ENV === 'development' || process.env.USE_MOCK_BROKER_API === 'true'

const ResponseSchema = z.object({
  status: z.literal('Success'),
  pagenumber: z.string(),
  totalpage: z.string(),
  totalrecord: z.string(),
  data: z.array(
    z.object({
      broker_code: z.string(),
      broker_name: z.string(),
    })
  ),
})

export interface BrokerRecord {
  brokerCode: string
  brokerName: string
}

export interface BrokerPage {
  data: BrokerRecord[]
  pageNumber: number
  totalPage: number
  totalRecord: number
}

export interface ListBrokersOptions {
  pageNumber?: number
  pageListCount?: number
  brokerName?: string
}

async function callRealBrokerAPI(opts: ListBrokersOptions): Promise<BrokerPage> {
  const upstreamBody: Record<string, string> = {
    mastername: 'broker_master',
  }
  if (opts.brokerName?.trim()) {
    upstreamBody.broker_name = opts.brokerName.trim()
  }

  const parsed = await callMasterAll(upstreamBody)
  const validated = ResponseSchema.parse(parsed)

  return {
    data: validated.data.map((row) => ({
      brokerCode: row.broker_code,
      brokerName: row.broker_name,
    })),
    pageNumber: Number(validated.pagenumber) || 1,
    totalPage: Number(validated.totalpage) || 1,
    totalRecord: Number(validated.totalrecord) || 0,
  }
}

export async function listBrokers(opts: ListBrokersOptions = {}): Promise<BrokerPage> {
  if (USE_MOCK_BROKER_API) {
    return mockListBrokers(opts)
  }

  try {
    return await callRealBrokerAPI(opts)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Broker API call failed'
    throw new Error(`Broker lookup failed: ${message}`, { cause: error })
  }
}
