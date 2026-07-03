# Insert Vendor Data API

**Method Type:** `POST`

**URL:** `https://kotakdevintapim.kotakmf.in/v1/internaluat/InsertVendorData`

> **Note:** Request is case sensitive.
> - **M** — Key and value should be passed for this parameter.
> - **O** — Key should be passed and value is optional for this parameter.

## Request Header

| Header Name | Header Value |
| --- | --- |
| `Kmamc-Subscription-Key` | `a874012da2814e58b3ce284805610023` |

## Request Parameters

| Parameter Name | Description | Data Type | Mandatory / Optional | Validation |
| --- | --- | --- | --- | --- |
| `vendorname` | Indicates the vendorname of the Vendor Data | VARCHAR | M | `a-zA-Z0` |
| `vendortype` | Indicates the vendortype of the Vendor Data | String | M | `[a-zA-Z]` |
| `inctaxpanno` | Indicates the inctaxpanno of the Vendor Data | Number | M | `[a-zA-Z ]` |
| `status` | Indicates the status of the Vendor Data | String | M | `[a-zA-Z]` |
| `servicetaxno` | Indicates the servicetaxno of the Vendor Data | String | O | `[a-zA-z]` |
| `location` | Indicates the location of the Vendor Data | String | M | `[a-zA-z]` |
| `servicetaxclass` | Indicates the servicetaxclass of the Vendor Data | String | O | `[a-zA-Z]` |
| `liabilitycode` | Indicates the liabilitycode of the Vendor Data | String | O | `[a-zA-Z ]` |
| `tdssection` | Indicates the tdssection of the Vendor Data | String | O | `[a-zA-Z ]` |
| `tdsrate` | Indicates the tdsrate of the Vendor Data | String | O | `[a-zA-Z]` |
| `authorisedate` | Indicates the authorisedate of the Vendor Data | String | O | `[a-zA-Z ]` |
| `authoriser` | Indicates the authoriser of the Vendor Data | String | O | `[a-zA-Z ]` |
| `oldvendorname` | Indicates the oldvendorname of the Vendor Data | String | O | `[a-zA-Z ]` |
| `oraclevendorcode` | Indicates the oraclevendorcode of the Vendor Data | String | O | `[a-zA-Z ]` |
| `msmeno` | Indicates the msmeno of the Vendor Data | String | O | `[a-zA-Z ]` |
| `einvoice` | Indicates the einvoice of the Vendor Data | String | O | `[a-zA-Z ]` |
| `address1` | Indicates the address1 of the Vendor Data | String | O | `[a-zA-Z ]` |
| `address2` | Indicates the address2 of the Vendor Data | String | O | `[a-zA-Z ]` |
| `pincode` | Indicates the pincode of the Vendor Data | String | O | `[a-zA-Z ]` |
| `telno` | Indicates the telno of the Vendor Data | String | O | `[a-zA-Z ]` |
| `mobno` | Indicates the mobno of the Vendor Data | String | O | `[a-zA-Z ]` |
| `faxno` | Indicates the faxno of the Vendor Data | String | O | `[a-zA-Z ]` |
| `natureofservice` | Indicates the natureofservice of the Vendor Data | String | O | `[a-zA-Z ]` |
| `vatno` | Indicates the vatno of the Vendor Data | String | O | `[a-zA-Z ]` |
| `wctno` | Indicates the wctno of the Vendor Data | String | O | `[a-zA-Z ]` |
| `contactperson` | Indicates the contactperson of the Vendor Data | String | O | `[a-zA-Z ]` |
| `apaygroup` | Indicates the apaygroup of the Vendor Data | String | O | `[a-zA-Z ]` |
| `gstin` | Indicates the gstin of the Vendor Data | String | O | `[a-zA-Z ]` |
| `emailid` | Indicates the emailid of the Vendor Data | String | O | `[a-zA-Z ]` |
| `state` | Indicates the state of the Vendor Data | String | O | `[a-zA-Z ]` |
| `statecode` | Indicates the statecode of the Vendor Data | String | O | `[a-zA-Z ]` |
| `bankname` | Indicates the bankname of the Vendor Data | String | O | `[a-zA-Z ]` |
| `ifsccode` | Indicates the ifsccode of the Vendor Data | String | O | `[a-zA-Z ]` |
| `accno` | Indicates the accno of the Vendor Data | String | O | `[a-zA-Z ]` |
| `paygroup` | Indicates the paygroup of the Vendor Data | String | O | `[a-zA-Z ]` |
| `tradename` | Indicates the tradename of the Vendor Data | String | M | `[a-zA-Z ]` |

## Response Parameters

| Parameter Name | Description | Data Type | Mandatory / Optional | Validation |
| --- | --- | --- | --- | --- |
| `VendorCode` | Indicates the VendorCode of the Vendor Data | String | M | `[A-Z][A-Z]` Alpha value |
| `Remark` | Indicates the Remark of the Vendor Data | String | M | `[A-Z][A-Z]` Alpha value |

## Functional Requirement

This API will fetch the InsertVendor Data from `KM_VENDOR_MASTER`, `KM_VENDOR_ADDRESS` table of `KMISPLUSUAT23` Schema.

## Sample JSON — Success

**Request**

```json
{
  "vendorname": "ZOI_Fintech",
  "vendortype": "Vendor",
  "inctaxpanno": "AAACI0030M",
  "status": "Companies",
  "servicetaxno": "AAEFK6476GT001",
  "location": "DELHI",
  "servicetaxclass": "Courier",
  "inputter": "",
  "liabilitycode": "",
  "tdssection": "",
  "tdsrate": "",
  "authorisedate": "",
  "authoriser": "",
  "authorisestatus": "",
  "oldvendorname": "",
  "oraclevendorcode": "",
  "msmeno": "",
  "einvoice": "",
  "address1": "",
  "address2": "",
  "pincode": "",
  "telno": "",
  "mobno": "",
  "faxno": "",
  "natureofservice": "",
  "vatno": "",
  "wctno": "",
  "contactperson": "",
  "gstin": "",
  "emailid": "",
  "state": "",
  "statecode": "",
  "bankname": "AAA",
  "ifsccode": "787878",
  "accno": "342143123213213213213",
  "paygroup": "qsr",
  "tradename": "test"
}
```

**Response**

```json
{
  "VendorCode": "008299",
  "Remark": "Require process successfully."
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
  "vendorname": "ZOI_Fintech",
  "vendortype": "Vendor",
  "inctaxpanno": "AAACI0030M",
  "status": "Companies",
  "servicetaxno": "AAEFK6476GT001",
  "location": "DELHI",
  "servicetaxclass": "Courier",
  "inputter": "",
  "liabilitycode": "",
  "tdssection": "",
  "tdsrate": "",
  "authorisedate": "",
  "authoriser": "",
  "authorisestatus": "",
  "oldvendorname": "",
  "oraclevendorcode": "",
  "msmeno": "",
  "einvoice": "",
  "address1": "",
  "address2": "",
  "pincode": "",
  "telno": "",
  "mobno": "",
  "faxno": "",
  "natureofservice": "",
  "vatno": "",
  "wctno": "",
  "contactperson": "",
  "gstin": "",
  "emailid": "",
  "state": "",
  "statecode": "",
  "bankname": "AAA",
  "ifsccode": "787878",
  "accno": "342143123213213213213",
  "paygroup": "qsr",
  "tradename": "test"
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

### GSTIN already exists (`Err-003`)

**Request** _(`vendorname` empty, `gstin` already present in DB)_

```json
{
  "vendorname": "",
  "vendortype": "Vendor",
  "inctaxpanno": "AAACI0030M",
  "status": "Companies",
  "servicetaxno": "AAEFK6476GT001",
  "location": "DELHI",
  "servicetaxclass": "Courier",
  "inputter": "",
  "liabilitycode": "",
  "tdssection": "",
  "tdsrate": "",
  "authorisedate": "",
  "authoriser": "",
  "authorisestatus": "",
  "oldvendorname": "",
  "oraclevendorcode": "",
  "msmeno": "",
  "einvoice": "",
  "address1": "",
  "address2": "",
  "pincode": "",
  "telno": "",
  "mobno": "",
  "faxno": "",
  "natureofservice": "",
  "vatno": "",
  "wctno": "",
  "contactperson": "",
  "gstin": "29AABCI3372H2ZH",
  "emailid": "",
  "state": "",
  "statecode": "",
  "bankname": "AAA",
  "ifsccode": "787878",
  "accno": "342143123213213213213",
  "paygroup": "qsr",
  "tradename": "test"
}
```

**Response**

```json
{
  "error": {
    "code": "Err-003",
    "message": "GSTIN Already Exist"
  }
}
```

### Internal error — table 2 (`Err-003`)

**Request**

```json
{
  "vendorname": "ZOI_Fintech",
  "vendortype": "Vendor",
  "inctaxpanno": "AAACI0030M",
  "status": "Companies",
  "servicetaxno": "AAEFK6476GT001",
  "location": "DELHI",
  "servicetaxclass": "Courier",
  "inputter": "",
  "liabilitycode": "",
  "tdssection": "",
  "tdsrate": "",
  "authorisedate": "",
  "authoriser": "",
  "authorisestatus": "",
  "oldvendorname": "",
  "oraclevendorcode": "",
  "msmeno": "",
  "einvoice": "",
  "address1": "",
  "address2": "",
  "pincode": "",
  "telno": "",
  "mobno": "",
  "faxno": "",
  "natureofservice": "",
  "vatno": "",
  "wctno": "",
  "contactperson": "",
  "gstin": "",
  "emailid": "",
  "state": "",
  "statecode": "",
  "bankname": "AAA",
  "ifsccode": "787878",
  "accno": "342143123213213213213",
  "paygroup": "qsr",
  "tradename": "test"
}
```

**Response**

```json
{
  "error": {
    "code": "Err-003",
    "message": "Somthing went wrong,Please try again after sometimes table 2."
  }
}
```

### Internal error — table 1 (`Err-003`)

**Request**

```json
{
  "vendorname": "ZOI_Fintech",
  "vendortype": "Vendor",
  "inctaxpanno": "AAACI0030M",
  "status": "Companies",
  "servicetaxno": "AAEFK6476GT001",
  "location": "DELHI",
  "servicetaxclass": "Courier",
  "inputter": "",
  "liabilitycode": "",
  "tdssection": "",
  "tdsrate": "",
  "authorisedate": "",
  "authoriser": "",
  "authorisestatus": "",
  "oldvendorname": "",
  "oraclevendorcode": "",
  "msmeno": "",
  "einvoice": "",
  "address1": "",
  "address2": "",
  "pincode": "",
  "telno": "",
  "mobno": "",
  "faxno": "",
  "natureofservice": "",
  "vatno": "",
  "wctno": "",
  "contactperson": "",
  "gstin": "",
  "emailid": "",
  "state": "",
  "statecode": "",
  "bankname": "AAA",
  "ifsccode": "787878",
  "accno": "342143123213213213213",
  "paygroup": "qsr",
  "tradename": "test"
}
```

**Response**

```json
{
  "error": {
    "code": "Err-003",
    "message": "Somthing went wrong,Please try again after sometimes table 1."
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
