# Get Hierarchy Data API

> **Note:** The entire request has to be encrypted. The response is encrypted only if it is a success; on failure it is not encrypted.

| Field | Value |
| --- | --- |
| Version | 2 |
| Author | sabari krishnan |
| Method Type | `POST` |
| URL | `https://kotakdevintapim.kotakmf.in/internaluat/GetHierarchyData/v2` |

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
| `Kmamc-Subscription-Key` | `3ebfaadeca834f5c94b1ff71342da1e6` |

## Request Parameters

| Parameter Name | Description | Data Type | Mandatory / Optional |
| --- | --- | --- | --- |
| `employeeid` | Indicates the employeeid of the Hierarchy Data | String | M |

## Response Parameters

| Parameter Name | Description | Data Type | Mandatory / Optional |
| --- | --- | --- | --- |
| `EMPLOYEE_ID` | Indicates the EMPLOYEE_ID of the Hierarchy Data | String | M |
| `EMPLOYEE_NAME` | Indicates the EMPLOYEE_NAME of the Hierarchy Data | String | M |
| `EMPLOYEE_EMAILID` | Indicates the EMPLOYEE_EMAILID of the Hierarchy Data | String | M |
| `EMPLOYEE_ACTIVE_STATUS` | Indicates the EMPLOYEE_ACTIVE_STATUS of the Hierarchy Data | String | M |
| `SUPERIOR_ID` | Indicates the SUPERIOR_ID of the Hierarchy Data | String | M |
| `SUPERIOR_NAME` | Indicates the SUPERIOR_NAME of the Hierarchy Data | String | M |
| `SUPERIOR_EMAILID` | Indicates the SUPERIOR_EMAILID of the Hierarchy Data | String | M |
| `SUPERIOR_ACTIVE_STATUS` | Indicates the SUPERIOR_ACTIVE_STATUS of the Hierarchy Data | String | M |

## Functional Requirement

This API will fetch the Hierarchy Data from the `get_emps` table of the `PETTYCASHUAT` Schema.

## Encryption / Decryption

AES-128-CBC with PKCS7 padding. Key and IV are both the 16-byte UTF-8 string `8080808080808080`. The ciphertext is Base64-encoded and made URL-safe (`+` → `-`, `/` → `_`).

### AES Decryption (C#)

```csharp
#r "Newtonsoft.Json"
#r "Microsoft.Azure.Workflows.Scripting"
#r "System.Security.Cryptography"
using System;
using System.IO;
using System.Text;
using System.Security.Cryptography;
using System.Threading.Tasks;
using Microsoft.Extensions.Logging;
using Microsoft.Azure.Workflows.Scripting;
using Newtonsoft.Json.Linq;

public static async Task<JObject> Run(WorkflowContext context, ILogger log)
{
    // Get the trigger input
    JToken triggerOutputs = (await context.GetTriggerResults().ConfigureAwait(false)).Outputs;
    string base64 = triggerOutputs?["body"]?["data"]?.ToString();
    if (string.IsNullOrEmpty(base64))
    {
        return JObject.FromObject(new { error = "Missing input data" });
    }

    // Optional fix for URL-safe base64
    base64 = base64.Replace('-', '+').Replace('_', '/');
    byte[] key = Encoding.UTF8.GetBytes("8080808080808080");
    byte[] iv = Encoding.UTF8.GetBytes("8080808080808080");
    string decryptedText;
    byte[] encryptedBytes = Convert.FromBase64String(base64);

    using var aesAlg = Aes.Create();
    aesAlg.Key = key;
    aesAlg.IV = iv;
    aesAlg.Mode = CipherMode.CBC;
    aesAlg.Padding = PaddingMode.PKCS7;
    using var decryptor = aesAlg.CreateDecryptor();
    using var msDecrypt = new MemoryStream(encryptedBytes);
    using var csDecrypt = new CryptoStream(msDecrypt, decryptor, CryptoStreamMode.Read);
    using var srDecrypt = new StreamReader(csDecrypt, Encoding.UTF8);
    decryptedText = srDecrypt.ReadToEnd();

    // Parse the decrypted string as JSON
    var json = JObject.Parse(decryptedText.Replace("\r", "").Replace("\r\n", "").Replace("\\n", "").Replace("\n", "").Replace("\\", "").Replace("\"{", "{").Replace("}\"", "}"));
    return json;
}
```

### AES Encryption (C#)

```csharp
#r "Newtonsoft.Json"
#r "Microsoft.Azure.Workflows.Scripting"
#r "System.Security.Cryptography"
using System;
using System.IO;
using System.Text;
using System.Security.Cryptography;
using System.Threading.Tasks;
using Microsoft.Extensions.Logging;
using Microsoft.Azure.Workflows.Scripting;
using Newtonsoft.Json.Linq;

public static async Task<string> Run(WorkflowContext context, ILogger log)
{
    try
    {
        // Get Oracle query output
        JToken oracleOutput = (await context.GetActionResults("Execute_Oracle_query").ConfigureAwait(false)).Outputs;
        var tableData = oracleOutput?["body"]?["ResultSets"]?["Table1"];
        if (tableData == null || !tableData.HasValues || (tableData is JArray array && array.Count == 0))
        {
            tableData = JToken.Parse(@"{
                ""error"": {
                    ""code"": ""Err-003"",
                    ""message"": ""No Data found for Given combination""
                }
            }");
        }

        // Convert the data to a plain JSON string
        string plainText = Newtonsoft.Json.JsonConvert.ToString(tableData.ToString(Newtonsoft.Json.Formatting.None));
        byte[] plainBytes = Encoding.UTF8.GetBytes(plainText);

        // Static key and IV (16 bytes each for AES-128)
        byte[] key = Encoding.UTF8.GetBytes("8080808080808080");
        byte[] iv = Encoding.UTF8.GetBytes("8080808080808080");
        string encryptedText;
        using (Aes aesAlg = Aes.Create())
        {
            aesAlg.Key = key;
            aesAlg.IV = iv;
            aesAlg.Mode = CipherMode.CBC;
            aesAlg.Padding = PaddingMode.PKCS7;
            using var msEncrypt = new MemoryStream();
            using (var csEncrypt = new CryptoStream(msEncrypt, aesAlg.CreateEncryptor(), CryptoStreamMode.Write))
            {
                csEncrypt.Write(plainBytes, 0, plainBytes.Length);
                csEncrypt.FlushFinalBlock();
            }

            // Base64 encode and make URL-safe
            encryptedText = Convert.ToBase64String(msEncrypt.ToArray())
                .Replace('+', '-')
                .Replace('/', '_');
        }

        // Return the encrypted text as a string
        return encryptedText;
    }
    catch (Exception ex)
    {
        log?.LogError(ex, "Error occurred during encryption");
        return ex.ToString();
    }
}
```

## Sample JSON — Success (Decrypted)

**Request**

```json
{
  "employeeid": "159"
}
```

**Response**

```json
{
  "Data": [
    {
      "EMPLOYEE_ID": "159",
      "EMPLOYEE_NAME": "Ananth Subramanian",
      "EMPLOYEE_EMAILID": "suman.yadav@mindcraft.in",
      "EMPLOYEE_ACTIVE_STATUS": "YES",
      "SUPERIOR_ID": "184",
      "SUPERIOR_NAME": "Krishnan Ramchandran",
      "SUPERIOR_EMAILID": "suman.yadav@mindcraft.in",
      "SUPERIOR_ACTIVE_STATUS": "YES"
    }
  ]
}
```

## Sample JSON — Success (Encrypted)

**Request**

```json
{
  "data": "aefGNyG3NJvvGEMYqMFjXX7hGfEcZwgTjt3W8BPRHao="
}
```

**Response**

```text
PlyI4eXOyYm0ypPAxrWoktUqGwcalUy0sAJggBeWbfvhhNdwmt5Wqaw1_xMCBUc9uoHzQ3MPyANYlW-luI8roLOOgI0LXujKLUMM8n7Wmlya6kSue4b9ysCP4WdZQHR_NsKkm7cHa1xBGvEAkH2dkT7qvSkTseIXhAwS6ifqDfrlBDRvUzcKANT6D9wWFFosznkRiUkE8FNLX_kOH8-ZygNErckDs5gYwbT7yBCG3unSeilNMJgPPrlQpwyTuLBfKapNByub7jkJPxnM85_RX1ohT5STmwapcRAE61kSTuEY5WC3BkDLVNAoLUccUqbeXVCSUpZsZDqIyC8CMSPAkjVG7ius1USGYrw2trztvC2JCD6NZ8PY7AhAJERP3Vgu1C9qKOTXLOFf_mJsmCcUsZTC2gymcFtld0CFn4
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
  "employeeid": ""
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

### Exception — Decryption / Encryption / Oracle (`Err-006`)

**Response**

```json
{
  "error": {
    "code": "Err-006",
    "message": "Something went wrong"
  }
}
```
