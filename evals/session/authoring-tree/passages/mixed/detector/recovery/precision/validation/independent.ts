import { qualify } from "../../../../direct/study.ts"
import { field, get } from "../targets.ts"

await qualify("detector/recovery/precision/validation","bf4ebbb2bdcb68967f665c77387dd27e12955f66",
  "3ad328af6afefa42a4f02cd11942e7e1666020e9e2d1c79dfe3990bd3dd7484d",field,await get("recovery"),await get("narrow"))
