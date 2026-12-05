import { account } from "./ar/account";
import { admin } from "./ar/admin";
import { common } from "./ar/common";
import { legal } from "./ar/legal";
import { seller } from "./ar/seller";
import { shop } from "./ar/shop";

/** Arabic plural forms, keyed by Intl.PluralRules("ar"). */
export type ArEntry = string | { zero?: string; one?: string; two?: string; few?: string; many?: string; other: string };
export type ArDict = Record<string, ArEntry>;

/** English text → Arabic. Split by area so each file stays readable. */
export const ar: ArDict = { ...common, ...shop, ...account, ...seller, ...admin, ...legal };
