# Get Master All API — Broker Master

**Method Type:** `POST`

**URL:** `https://kotakdevintapim.kotakmf.in/internaluat/getmasterall/v3`

> **Note:** Request is case sensitive.
> - **M** — Key and value should be passed for this parameter.
> - **O** — Key should be passed and value is optional for this parameter.

### Encryption by status code

| Status Code | Encrypted |
| --- | --- |
| 200 | Yes |
| 401 | No |
| 400 | No |
| 502 | No |
| 500 | No |

## Request Header

| Header Name | Header Value |
| --- | --- |
| `Kmamc-Subscription-Key` | `385e371d4a9e41549db6626f2e4914e` |

## Request Parameters

| Parameter Name | Description | Data Type | Mandatory / Optional | Notes |
| --- | --- | --- | --- | --- |
| `mastername` | Indicates the mastername of the Master Data | String | M | Only for mastername `broker_master`. |
| `pagenumber` | Indicates the pagenumber of the Master Data (default `1`) | String | O | Only for mastername `broker_master`. |
| `pagelistcount` | Indicates the pagelistcount of the Master Data (default `50`) | String | O | Only for mastername `broker_master`. |
| `broker_name` | Indicates the broker_name of the Master Data | String | O | |

## Response Parameters

| Parameter Name | Description | Data Type | Mandatory / Optional | Notes |
| --- | --- | --- | --- | --- |
| `master_name` | Indicates the Master_Name of the Master Data | String | M | Only for mastername `broker_master`. |
| `pagenumber` | Indicates the pagenumber of the Master Data | String | M | Only for mastername `broker_master`. |
| `totalpage` | Indicates the totalpage of the Master Data | String | M | Only for mastername `broker_master`. |
| `totalrecord` | Indicates the totalrecord of the Master Data | String | M | Only for mastername `broker_master`. |
| `data` | Indicates the Data of the Master Data | Array | M | |

## Sample JSON — Success (Decrypted)

### Filter by `broker_name`

**Request**

```json
{
  "mastername": "broker_master",
  "broker_name": "Nirav Anantray Ghelani"
}
```

**Response**

```json
{
  "status": "Success",
  "master_name": "BROKER_MASTER",
  "pagenumber": "1",
  "totalpage": "1",
  "totalrecord": "1",
  "data": [
    { "broker_code": "ARN-96143", "broker_name": "Nirav Anantray Ghelani" }
  ]
}
```

### Master name only (default paging)

**Request**

```json
{
  "mastername": "broker_master"
}
```

**Response**

```json
{
  "status": "Success",
  "master_name": "BROKER_MASTER",
  "pagenumber": "1",
  "totalpage": "1917",
  "totalrecord": "95833",
  "data": [
    { "broker_code": "000077", "broker_name": "Direct Consolidated" },
    { "broker_code": "000739", "broker_name": "Direct Consolidated" },
    { "broker_code": "003", "broker_name": "Asit C. Mehta Investment Intermediates Ltd" },
    { "broker_code": "0100951", "broker_name": "SBI Capital Markets Ltd Consolidated" },
    { "broker_code": "0101214", "broker_name": "Nuvama Wealth Management Limited" },
    { "broker_code": "0101621", "broker_name": "Dalal & Broacha Stock Broking Pvt. Ltd." },
    { "broker_code": "0103225", "broker_name": "J G Shah Financial Consultants Pvt Ltd Consol" },
    { "broker_code": "0103250", "broker_name": "JM Morgan Stanley Retail Services Ltd Consoli" },
    { "broker_code": "0103454", "broker_name": "Kamal S Kabra Consolidated" },
    { "broker_code": "010536", "broker_name": "Natverlal & Sons Stock Brokers Pvt Ltd Consol" }
  ]
}
```

### With `pagenumber` and `pagelistcount`

**Request**

```json
{
  "mastername": "broker_master",
  "pagenumber": "1",
  "pagelistcount": "1"
}
```

**Response**

```json
{
  "status": "Success",
  "master_name": "BROKER_MASTER",
  "pagenumber": "1",
  "totalpage": "95833",
  "totalrecord": "95833",
  "data": [
    { "broker_code": "000077", "broker_name": "Direct-Consolidated" }
  ]
}
```

## Sample JSON — Failed

### Empty request — schema mismatch

**Request:** _(empty)_

**Response**

```json
{
  "error": {
    "code": "TriggerInputSchemaMismatch",
    "message": "The input body for trigger 'Request' of type 'Request' did not match its schema definition. The input body is missing required schema properties. "
  }
}
```

### Missing mandatory field/values (`Err-001`)

**Request**

```json
{
  "mastername": ""
}
```

**Response**

```json
{
  "error": {
    "code": "Err-001",
    "message": "Missing Mandatory Field/ Values"
  }
}
```

### IP not whitelisted

**Response**

```json
{
  "statusCode": 403,
  "message": "Forbidden"
}
```

### Invalid subscription

**Response**

```json
{
  "statusCode": 401,
  "message": "Access denied due to invalid subscription key. Make sure to provide a valid key for an active subscription."
}
```

### Subscription key missing

**Response**

```json
{
  "statusCode": 401,
  "message": "Access denied due to missing subscription key. Make sure to include subscription key when making requests to an API."
}
```

### Exception — Decryption / Encryption / Postgres (`Err-006`)

**Response**

```json
{
  "error": {
    "code": "Err-006",
    "message": "Something went wrong"
  }
}
```
