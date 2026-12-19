import { qualify } from "../../../direct/study.ts"
import { field, get } from "./targets.ts"

await qualify("detector/recovery/precision","bf4ebbb2bdcb68967f665c77387dd27e12955f66",
  "99d61771437abe9d26d37da2e6dd56a6d4396803e729e4beab708aa7e902b839",field,await get("recovery"),await get("combined"))
