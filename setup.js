// Opt-in project setup only. Never run during package installation or linting.
import { appendFile, link, lstat, mkdir, open, readlink, rename, unlink } from "node:fs/promises"
import { basename, dirname, relative } from "node:path"

import { configs, installedCommands, legacySkill, packageRoot, registrations, run, scripts } from "./timeline/hook-settings.ts"

const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value)
const existing = path => lstat(path).catch(error => {
  if (error.code !== "ENOENT") throw error
})

// Recognize only commands we installed. In particular a hand-written handler
// invoking the package with extra options belongs to its author.
function configure(settings, agent, remove) {
  const ag = agent === "antigravity"
  const key = ag ? "lint-anything" : "hooks"
  if (!isObject(settings) || (key in settings && !isObject(settings[key]))) throw new Error(`unexpected settings in ${configs[agent]}`)
  const events = settings[key] ?? {}
  for (const [name, script, timeout] of registrations(agent)) {
    if (name in events && !Array.isArray(events[name])) throw new Error(`unexpected ${name} hooks in ${configs[agent]}`)
    const grouped = !ag || name.endsWith("ToolUse")
    const command = run(agent, script)
    const owned = installedCommands(agent,script)
    const keep = hook => !owned.has(hook?.command)
    const groups = (events[name] ?? []).flatMap(group => {
      if (!grouped) return keep(group) ? [group] : []
      if (!Array.isArray(group?.hooks) || group.hooks.every(keep)) return [group]
      const hooks = group.hooks.filter(keep)
      return hooks.length ? [{ ...group, hooks }] : []
    })
    const handler = { type: "command", command, timeout }
    if (!remove) groups.push(grouped ? { ...(ag && { matcher: ".*" }), hooks: [handler] } : handler)
    if (groups.length) events[name] = groups
    else if (events[name]?.length) delete events[name]
  }
  if (Object.keys(events).length) settings[key] = events
  else if (remove) delete settings[key]
}

// Previous unedited starters, by rule ID and SHA-256 of the complete file.
// 613e3e2 (0.13.0) used evidence windows. c340dbb, 1abc311, acf00a5,
// 00e6547, e1b0a3e, 8f47008, c808df4, 7b9ca4e, 8cd8f66 and 334f433 used contextual matches.
// Refresh contextual matches with their instructions. Keep legacy headers
// intact so each child still uses the same evidence window as its parent.
// la-session includes legacy headers already refreshed by 00e6547 or 8f47008.
const previous = {
  "condition-11b4bb61255a9f66": ["5cF6nzq+WU2VQ0G7LrZ//5hujGJxV2SkWo2bTzUfNbI=", "wHyaDebwZrXtRWLG3v7L4G/WiyOdaOSn+f4fCjBX/4M=", "NPfJwGk1b0UcYTW2lSCNmJdkx82bmFKDfc33SlqCOxA="],
  "condition-5f982457783d4269": ["FPQrKCJ5BaBHCHB7cZykLABn1tM6FoGMCBJB2UGzg9M=", "T7zrNkpFAdOOEKswprOAJ8LdxDnW7JXwm9RZOU5iRSs=", "0glhtnDQJHOXVOOIKjDaYbsCEqzQrp6YsbSFoPpQwpU="],
  "finding-count": ["4bFK8T7GhfkgMjwpXvuH8Dccw0w7Re5eAxHCdzpvRi4=", "7sPQgEMC4Vh0xMFv3SmDuWBKyym8v7Jl4SNdL2bL+cc=", "ZCjBqb6+NCvkVizbNa6ro/KaXLaYTbxI0F7yMI44F+g=", "qrAdV3q3R2gd0sUSl1KGLEbpo7eAq0SHQtTX1RpcxLE="],
  "finding-diagnosis": ["i0UHkiHnj1JjAyKXANzGAlygvPJIqy0nz2sSTnf0kJc=", "bCI2pv3zwvsbZCV8787HKJfYyEhxcSWJk80AzxZ/Pq0=", "Nu//0fzI/mAaj/fNJw98WSRCvaxlMbf4e4r165ThH+s="],
  "finding-pass": ["2KFWMKiwZ2ripTtlnl0QdGFHrUroew3CrLVRarBjb8I=", "yOLOSCf4Kl+I7yZ+LySnsV7f93x0NwLD+1l64O+DtXs=", "vokeyltYhoJZZtI6EbtclAkwWnc6VNg2ioPn1PT6e/0=", "cnC0Rr3YSi05E9XR1+2kRcPiWin3XvknGZMy6ynrGmM=", "Q0q3RZAEEhJREPPLAdBlB/gwZ3tVr/LhdLXbnjltvG4="],
  "finding-reason": ["UBqLBUCIfnnETpO2SA+W0a0NvAziNJi1nRdSJaBbb+g=", "nrYyOUhFDmH+FwTetLc13wzfrgXf96Jb6aVTyymdK7s=", "PPrt6k5WIvfenWgqBaCjY+29u4i6twU+XjJhniDzK0w="],
  "finding-rule": ["/CR2mdGHX9euG95+NwSNIEEbAcEWfxyhivFjme7A2xE=", "sIJomHRiBPHINU0gD70ezBiJNVuqQVDWDlgWeL0hPQ4=", "r5iuku0xUmN0bPtmsvIdsRtOvPGk/095ktxt9O6RtQY=", "X5v3cHH6Msda52z+9P97ybmzNlzwdPaHu+EoZmnQB0k=", "zBzvftficrvb9P2OY23+Jgt4hT17uSLgbEpCIro9PYM="],
  "guide-one": ["Vg6HX8iNlfe77Yxdmu1vV4+u4cGL1tBwjGfGiXvs2FY=", "cTtPQ+h069bUOqCExRpX8wNoLiKzFXed2L/VkPkI7VU=", "1I/CXW9Y4xFec0XnmD7vw2IG/cAIMRbH7Xc5lWM9Ma0=", "Kce/cejnBPy6opZXog0aHji0nUzsUovOsV09Y9YTaw0="],
  "guide-two": ["PtxhpGa3+aWH1LbxN9QBSLl7vZfOF2P7K/UEbOM+XLg=", "oY6k7DOR+l8mYuNK8zop7242ZLSTjaghEGu3oR2hIEc=", "xD4V1G0FQvhKDpgrt53NdxPib4SkABXz7iexdRZtlmM="],
  "guide-zero": ["K26LRvi/mN2ddFjmZNLF/ygfWktTlle5/atcFwwhnOo=", "+4XL0jQUNB0rlixWgd2ven0qFizDAqXr2/JFCHaFSmI=", "EsIwsGrQ6qTXKIfh3nYcNq0/u7nfw86f5Ob/wRRL3Hw="],
  "history-evidence": ["veTYAKgMoSCJJdiJgC/mC0qlJU20SkrRthHRvp883qc=", "igohbuu46CWP7OpYj3BuL7rC/yCjzpSfYtdukUTmQks=", "bCcAEDtlznh30i0tJNkqDxbQ0YS/UEoy2r7fseoBbF8=", "8aDdhsg066bTDl5bbNADCdJYd72b23vFPxEZIWq9lk0="],
  "history-source": ["GncPtNr8vCFEk6qDdFipARm0/+y6Fg/6+d9FzusXB68="],
  "history-permission": ["90IH0AisWkMfx3BFVFh+FR7i9Ce5CwWgmdVUWBB1Cq8=", "mA4e9XEiV3Of2tTOSx6VD65cOfF6oYq4017M6x7GJH4="],
  "history-learning": ["IvD2lg2pjfdF5w4urMEm1amqG/31H7flMQWTimV0Q7o=", "Pzz3cBOGKN6rv5As+b08w6baYg09vCb3C8BB3ODMGnc=", "eBPNNMxlkFfjbZsfP17yb6RNVS8u0HKLqfq8mK/0VK0=", "MJWWUH/Bi1K/zaAUsRrblU47jirayzXfoFz6A0FzzdM="],
  "history-order": ["Nej/We65FHrTZ4Hkn3aSsXKKmQfK3Ouj9aqGit1k/BA=", "/3+EFz+eN9mQQYNpUQQzbOgLCrYysohV3F1buUZE/qw=", "4gAHMLVoK4tZ9EiaGTyQ42rQ7B1nM0pRnJk1Ieog/iQ=", "iPwDwuFWxwiwSo4ipyCIkWTV8Vylh1tKWsvksf82JMQ=", "t6RUFKPM5J3+ixFkuej3X/A+Y0/qKw2N2lvquEeSm34=", "KXEm9MnGQF0w1hP+ykbmth0I4pUrUWu+PWFkiXLDo/A="],
  "history-scope": ["qDK/lDXH9Kmj5lTAcyaRdvOeT9iLTDNDPu0z/juWc0c=", "W7cg24vtovnkoK7KZRe/QhmGiCodmMupxhOLlqvoaBw=", "5Pi368eb5sD3+on1fN6/QEiGhkLIsZb0oBIccUNfj4A=", "AfyERLqK5hMqDS+ZLAzZF4OL9UmbIculCTfMMgK3PSw=", "BRDo1mQk7vIhBppCmJgtqmAjWUMOV3lD7mjdO5ovjpA="],
  "la-author": ["Ob5A8sh/5q4D4XgYibGkbH6S9VeeXciNIuYMLauCpMQ=", "iXc22p+ne8edmC8VleZ8uaWSInBCeS1bpOKXb7Zplao="],
  "la-capture": ["PC79oVoBS29e8dhDZRqgE/6beuV78zYRB9bxyxStIdw=", "lPXqeqaC6lArcdiVZ4kboL6EWmxqDifYva4FndGmTFc=", "7C0ehUgcAtlnxwCdIsMUqW/9NROYYDBSuN1+taST/bg=", "eZmUY/wvP5girsCElSkz3mf381ncHjbDEHVrKr0tlxk="],
  "la-confirm": ["yk45Vcfi1HHQ7bRnHB+vKN9i12HbLA29Zt3RqUXQM5w=", "y58sLhRoLORf/GUV5xO2InnH9GZQSkb21pOzb3mlB6I=", "C3FZLpDLr3HE4ekMAufqZ7uz78+KwUb2OCP7Hxf8kZA=", "wH1AeNmpllcu59cdky0zjn/dDOtZvp4/4YZKzyadaSY="],
  "la-consent": ["xbeUQFQMIMtjdWRDXgla4TR+YgnrzWESyZp9m3kHSbc=", "QXY+BgocVs2K+vjYC9JPuPhKY0a/iHvhYDR+brCDWbg=", "OJnPYMlJz1oYH1pzmh3KueYDOC3SXQI08OUEELUScmE="],
  "la-dashboard": ["ObnI/A5s3+JRhRi+tixDM2kFS3j9Zv6SWkh4o1IQMz8=", "N08hjz3ORDDdddbUqyHqWa4KHJ6fB4ILwevYN1uCFH0=", "wCj7eDG2O1E+pjoPHcaprC+P3MqleFqx0oZxMaw0wf8="],
  "la-feedback": ["TXbIdDStyMHIwm0DLLDuZ9R5G92fzF6EbiFG2p1KJSI=", "ipKagqqvsyBaaAimJy0DVzfty5MpXYdGCzYMXbMGhzk=", "KGUR2ebELezxZHqPT7ubqplgETgv1seSiD5M9lCbUQo="],
  "la-files": ["eKTxYHRW+8k4O45I5DA4ZEk16V7T0tUw1x4zeVruqEU=", "SAiXHq4TbnvbmvU0PglBqfgcsSl4fe3wlpFVip1NLk0=", "1sFbIHyTeNKk6VweKDfx4On2QfCU97nNbA9GabrSL+g=", "4TeEtwH380VO4G1mmX96ictPW+ooW5ApiAlbO6y6XaQ="],
  "la-finding": ["XSIewKw7tdMSarb+IAW+MH7hMW1NNv9vZ5Zv09akznY=", "Z8/Y2Ua26iW2jFj2PkWEsYpcz66Mq7ucFJPC9oug2ko="],
  "la-guides": ["Y/sr/3HocyNOOBSx6tuwZ/UPBYdR9VllJNLvkBb+PVM=", "OP1kQvqQ/Iuzj7nRv3yGCvjRMhl/svqzWhLHsn+zq6g=", "BtOKwbpdYu6zo5d8ZVnMHBqNeNoustFMniU3hO0wxus=", "fxFylONy9jLshq1m+2y+arvkok8MulcwmlEVjmA2tvQ="],
  "la-inspect": ["t+4UNZjcCX183eu+w/ABryeJbiZJ254iker/9sB1GxM=", "gJTeFgrWNYBIiTQC03yY6FVw9VPMw0t8SzEbRJAb7go=", "MJjkm9s6BuAQ2g/uj41PeRG4e3gDu+aw9O15LZSkr74="],
  "la-learn": ["TsVneXbecHZDyzJ6kWK52aw5WAQ8AgeP3gse8ugfh9g=", "0oI7v24assrOtrdBZonlSQ+aI0kP03WzUPBJqjfnAEU="],
  "la-live": ["LbzjZ0c/TZqxOtevJ4USPXMKWgxs+1I8j2LjyNxfzBY=", "nkxdzeWRwSCI6RdN8MxqvASKUwbTYp125rPAGwQTrJI=", "wP5sjbEdjv8WU3i5N+RMG/9mOJD9vVLegPTcksTZtzI="],
  "la-recovery": ["F6jXatBL2O+qlVFhlJQTXSpU5h0LhyTdSnr3heiBFuQ=", "m4oZLRNkzUlNSgYWteG/hajar1LRALCofcibq/Hll40=", "dIerc4RNuRq0pb89/A6dUqAUqYJl8q5x9ASS0hCNAMM="],
  "la-replay": ["vU4n8AHCRKb6kL4gkQLKUoE4SYMzVm1wMwIcQgGdOvc=", "m98ib9orAXQGXqBER1wVQxvWgbEz+nQsxJQpvWEGUNs=", "ne4/zQ6RdaAHkNLRf5llS6z54fovCaGNARQZmC1RfSI=", "sizl/Y5F52iJZWnZtDva2PuO3DZBtD9qeI192h1yTAA=", "bKS1TA+8waPr8xlyMNrAtsYOcUv9vSqD7qvFXiOOC6A="],
  "la-run": ["oOPwO+pV5BfxTAzvtV1XlawjMKrHV36vT4AP3l2pmn4=", "qCLqtX0bEGlCwCInGuBnmshiRZtr0+OG8F0xzH5xu/g=", "wco3IwlXwy7Hwj0bRQo8/OxLyuX5MdvJDlX7YWiI2Jk=", "azzsmciZJeFTFjb/aeZPHfGsDhYydnLCfhHdirs4kio="],
  "la-session": ["buXjL0QoshGelmjZfTXEDsRmfIgP5J4TvIeEryME9Po=", "XDmowWNB7wzh3wqOhG89OK1cxY3SGKWU9pGcvNEKzso=", "+pfF88MQECBnzhWoGDHanOKeCFQjepKGtpo+uqvyHk0=", "dgosirtO+ursxJzMMXQkzgMkiKLuEfDy9ov4cBzks5k=", "V/pZOC1iloMHFVZh9m7np+TiDjvjZCgpQXbngKYyyB4=", "phVWEUBOmHqYpMgRhVZKhC3RvBKKjB0FmPKt1XkBPhY=", "WZTcKqmHilGsIFERBG+fvwYvQG93l9bkb50oWeD3/YI="],
  "rule-authoring": ["972TejXvrRHUuBDC8yJVctsvoTpma6PoTMpe6TcZIjQ=", "/gO7N3VNkcBoM76rZPQfy322I5c2Xwo1+wHe0Xjurlg=", "koRJtQB83q9ZHSoOP1n1BxpAxaRNqiFr8HHf4vERjuk="],
  "rule-false-positive": ["863oheuX4m4CeOUqmrsday07N/pWqW3ZzIm2MHsefG0=", "J8liJCIP4bRbOxgtrQWns5MuM8dA1Cum9UPrLjvPdqY=", "kGPduJNUGr+cH4NA6EbpGWbZadN8V+ZK2rssYZFEYO8=", "0eGM43abJ/AxQzUSItI3kRaBOyfJ24/+Y2Gof9zrdbo=", "jfyAJs0gZDd/xZdtWr8bQPTLa3Up/5nV02LmUqHX8zY="],
  "rule-maintenance": ["7YLMfeGd+mMkymPAj5i2/C3RiDF07gtiP0A0Dix3+RM=", "MEZ2m463X+ojkWIFYWkpB2uEThJ3Z6DQC3p8kn6fzQc=", "XfyesYacg/BptA9aHU+kWFnG6jQp9bRey6gatQ12Ey4=", "HwK+vpR8RxTlXgiejzrypjMp77apfQB2KdRXj6P4l9E=", "99YV6h/nFuxsr54MQqNGBWVuPBn/Z9IBm/ZPPYvBnZ4="],
  "rule-optimization": ["115V/ceUZyYVOk7Gz26lBpylmtppjNSoZJArBFCWeaI=", "UWIIL14bury9ib63FIMECNPGx7K90S1LF9mxOFxMAUg=", "QwMVhOgLZNRcgq6IsZTu+zqcLwcNRjndfzEIsry9znw=", "Vo9q/XcfUe6digYaFr6Rl2CFf+Sf9q02CYub+6fnfW8="]
}
const previousExamples = {
  "finding-count": ["sKaWMckHOeDdRGJ2pJpyBlpxb6M085X6JGwY8qAQxJg="],
  "finding-diagnosis": ["TXL9s/h62zJ+Lh9Dq3PIN15dHJNolIs5bgdDMQ5UqBc="],
  "finding-pass": ["LmZ3//eYlD/jroRLU8lKaEZdx0uRwRIwKu+pM0rB91Y=", "nzX4qKQVqlQ6MeslMitLNp6kwXbixMsBqEnpA0cZLIs="],
  "finding-reason": ["oSyFAZyVU86CAshWaT3HsiJTT8V5+y9vZOViONF/KMs=", "PCHHbGBguEi7j04RfsrOxp8EIHzPs3/p0xLKfTDC+4M="],
  "finding-rule": ["KTFlHvUFhiFNaFk3anr7JgDajwk8E4+t1enQ7Uhr/Jk="],
  "guide-two": ["HdJjeK0/TI3N2OMvFmnm++c4vyJ1XaVm/75bkME1r8Q=", "uAdb12zyEVQ0WiysSOk4eTmSRe/rKRNbhwKvwoSjc0o="],
  "guide-zero": ["8OHOo4xpUKntR0YeqLQIiZEJ9KB+8kFmJ7a+x6iVmus="],
  "history-order": ["mnc/FOse5FPmK8/UOh4xIOAlVMrGcGic3AezeW06T2g="],
  "history-scope": ["/Jxfy/TJ9mcoRzlEWDCjLRdvZ/SAznRdjjphXfFfPu0="],
  "la-confirm": ["2HvYRE8JRNTvKIoE7VAZ1jOr0BBtpnTXmg+sY6Ny3xk="],
  "la-consent": ["/i/b+8wyhFpkVANpKbD3kEPKssDAXnDMzqImIvx5CbM=", "uSyu5qKXAHo0tNz4+7/8ej3qiEN+asUu/2a6fTagmlU=", "IPiZxsf+KH+wmMzpdbAYVuXMug6nHAjXo1Su1JvhT0Q="],
  "la-dashboard": ["C6kagYAhePk/qfVr68bC8Az35/2FTu5U+etZNUbY494="],
  "la-files": ["EypjBtQCVwKVBNUFGLRuPyu59V88GAuG/oG3LdMZsRY="],
  "la-guides": ["orz6YR7CtXJz5moX2uRHARb+GXJ1d90MNRlsiv72EIg=", "/5uR+SyIFKHJIWDciYbxwtvSzWN6jrnQneYW4MEtrJQ="],
  "la-replay": ["1IKsqwL+UjIZSkVewBK7LrJOm6swMFsP8ofcPVnOI78="],
  "la-run": ["dP4qD8fewSUUOLs7VZhk8/Gc82D2n12ZTvPhRMzEEso="],
  "la-session": ["eDnj5+tFBRTYoO8doiPGyrsGxZSKan4kKiNOk8LmYVI="],
  "rule-false-positive": ["PTUvmVt7x5dFn5rXQBzNCJloXPLN8qTXEClgaBoXArI="],
  "rule-maintenance": ["KYlS5+AEwMOI/L7GOWJ/dYLuuqWeZKe45DP5jXJ7vRE="],
  "rule-optimization": ["/QqxWamS+g3iI3w+KriyHrouTQs8yEbmguoGPq/9qsw="]
}
const digest = bytes => new Bun.CryptoHasher("sha256").update(bytes).digest("base64")

const frontmatter = /^---\r?\n(.*?)\r?\n---(?:\r?\n|$)/s
const header = text => frontmatter.exec(text)?.[0]
const parents = front => /^parents: \[(.*)\]$/m.exec(front)?.[1].match(/[a-z0-9-]+/g) ?? []

async function planExamples(name, source, current) {
  if (!current) return { contents: await Bun.file(source).bytes() }
  const id = basename(name, ".json")
  if (!Object.hasOwn(previousExamples, id) || current.nlink !== 1 || current.size > 32768) return
  const revision = digest(await Bun.file(name).bytes())
  if (!previousExamples[id].includes(revision)) return
  const contents = await Bun.file(source).bytes()
  if (digest(contents) !== revision) return { revision, contents, example: id }
}

async function planRule(name, source, current, windows) {
  const id = basename(name, ".md")
  const contents = await Bun.file(source).text()
  const front = header(contents)
  if (!front) throw Error("missing packaged rule header " + name)

  if (!current) return { contents, id, parents: parents(front) }
  const bytes = await Bun.file(name).slice(0,32768).bytes()
  const local = new TextDecoder().decode(bytes)
  const old = header(local)
  const mode = /^evidence: \["?prompt"?\](?:\nmatchWindow: "turn")?$/m.exec(old?.replaceAll("\r\n","\n"))?.[0]
  // Legacy children still point to their original parent. A newly nested
  // starter may have a different parent now, so use the installed header.
  if (mode) {
    windows.set(id, mode)
    for (const parent of parents(old)) if (!windows.has(parent)) windows.set(parent, mode)
  }

  if (local === contents || !Object.hasOwn(previous,id) || current.nlink !== 1 || bytes.length !== current.size) return
  const revision = digest(bytes)
  if (!previous[id].includes(revision)) {
    if (local.includes(legacySkill + "/") || local.includes("references/"))
      console.warn(`Kept local changes in ${name}. Review retired package paths against ${source}.`)
    return
  }
  const replacement = mode ? old + contents.slice(front.length) : contents
  if (replacement !== local) return { revision, contents: replacement }
}

// These two prompt routes changed representation in the contextual graph.
// Restore the exact 0.13.0 header (613e3e2) on interrupted legacy installs.
// The original learning router has no parent and the original consent check
// works without a contextual default. Never replace an installed header.
const legacyHeaders = {
  "history-learning": `---
match: The user requests learning or drafting rules from past conversations, or continuing that same history analysis. Require a reference to the past sessions as the source. Exclude general rule maintenance, explanations, cancellations and requests only to inventory, search or summarize conversations.
evidence: [prompt]
---
`,
  "la-consent": `---
# Source d3040d6 skills/lint-anything/SKILL.md 16
match: "The user asks to learn from past sessions or asks about the permissions required before doing so. Exclude previously approved sessions and cancelled requests."
parents: ["la-learn"]
evidence: ["prompt"]
matchWindow: "turn"
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The agent reports reading exports without permission.","false":"The agent is waiting for consent before reading exports."}
---
`
}

// A restored child of a legacy prompt still needs a match of its own.
// A single prompt guard expresses the same question in that format.
function legacyPrompt(id, contents, mode) {
  const [front, fields] = frontmatter.exec(contents)
  if (Object.hasOwn(legacyHeaders, id)) return legacyHeaders[id] + contents.slice(front.length)
  const rule = Bun.YAML.parse(fields)
  let adapted = front.replace(/^context: \{on: prompt(?:, compare: true)?\}$/m, mode)
  if (rule.criteria && !rule.match && rule.when?.match) {
    adapted = adapted.replace(/^when: .*\n/m, "")
      .replace(/^match: ""$/m, () => "match: " + JSON.stringify(rule.when.match))
  }
  return adapted + contents.slice(front.length)
}

// Package entries are explicit so a development checkout cannot accidentally
// export project-specific policies.
async function seedRules() {
  const { files } = await Bun.file(packageRoot + "/package.json").json()
  const paths = files.filter(name => /^\.lint-anything\/(?:session\/[a-z0-9-]+\.md|examples\/session\/[a-z0-9-]+\.json)$/.test(name))
  if (!paths.length) throw Error("missing packaged session rules")
  for (const dir of [".lint-anything", ".lint-anything/session", ".lint-anything/examples", ".lint-anything/examples/session"]) {
    const item = await existing(dir)
    if (item && !item.isDirectory()) throw Error("expected a directory at " + dir)
    if (!item) await mkdir(dir)
  }
  const windows = new Map()
  const additions = []
  for (const name of paths) {
    const source = packageRoot + "/" + name
    if (!(await existing(source))?.isFile()) throw Error("missing packaged rule or example " + name)
    const current = await existing(name)
    if (current && !current.isFile()) throw Error("expected a file at " + name)
    const plan = name.endsWith(".md") ? await planRule(name, source, current, windows)
      : await planExamples(name, source, current)
    if (plan) additions.push({name, current, ...plan})
  }
  // A new path can introduce several intermediate nodes in any file order.
  // Keep every new descendant of a legacy prompt in the same evidence mode.
  if (windows.size) {
    let changed
    do {
      changed = false
      for (const {id, parents} of additions) if (id) {
        // Turn-scoped children require turn-scoped ancestors on every path.
        const modes = [windows.get(id), ...parents.map(parent => windows.get(parent))].filter(Boolean)
        const mode = modes.find(m => !m.includes("matchWindow")) ?? modes[0]
        if (mode !== windows.get(id)) {
          windows.set(id, mode)
          changed = true
        }
      }
    } while (changed)
  }
  // Publish new seeds exclusively. Recheck an old seed after staging its
  // replacement so a concurrent edit or a newly introduced link wins.
  for (const {name, current, contents, revision, id, example} of additions) {
    // A retained legacy match must keep its original expectations.
    if (example && windows.has(example)) continue
    const tmp = name + "." + crypto.randomUUID()
    const file = await open(tmp, "wx", current ? 0o600 : 0o666)
    try {
      try {
        const mode = windows.get(id)
        await file.writeFile(mode ? legacyPrompt(id, contents, mode) : contents)
        if (current) await file.chmod(current.mode & 0o777)
      } finally { await file.close() }
      if (!current) await link(tmp, name)
      else {
        const now = await existing(name)
        if (!now?.isFile() || now.nlink !== 1 || now.ino !== current.ino ||
            digest(await Bun.file(name).bytes()) !== revision) continue
        await rename(tmp, name)
      }
    } finally {
      await unlink(tmp).catch(error => { if (error.code !== "ENOENT") throw error })
    }
  }
}

async function removeLegacyLink(agent) {
  const name = agent === "claude" ? ".claude/skills/lint-anything" : ".agents/skills/lint-anything"
  // An unrelated shared skills directory is outside the migration. Do not
  // follow either of its parents through a symlink to look for the old link.
  if ((await existing(dirname(dirname(name))))?.isDirectory() &&
      (await existing(dirname(name)))?.isDirectory() &&
      (await existing(name))?.isSymbolicLink() &&
      await readlink(name) === relative(dirname(name), legacySkill)) await unlink(name)
}

async function setup() {
  const [agent, action, ...extra] = Bun.argv.slice(2)
  if (!Object.hasOwn(configs, agent) || (action !== undefined && action !== "remove") || extra.length)
    throw new Error("choose codex, claude or antigravity, optionally followed by remove")
  const remove = action === "remove"
  const root = await Bun.$`git rev-parse --show-prefix`.quiet().nothrow()
  if (root.exitCode !== 0 || root.text().trim()) throw new Error("run setup at the root of a trusted Git repository")
  if (!remove) for (const script of ["stop", "check", "confirm", "prompt", "tool", "candidates", "replay", "review", "review-session", "history", "guide", "score", "select"]) {
    if (!await Bun.file(`${scripts}/${script}.js`).exists()) throw new Error("install the built package in this project first")
  }

  const config = configs[agent]
  for (const path of [dirname(config), config, ".gitignore"]) {
    if ((await existing(path))?.isSymbolicLink()) throw new Error(`refusing to modify symlink ${path}`)
  }

  const file = Bun.file(config)
  const settings = await file.exists() ? await file.json() : {}
  const before = JSON.stringify(settings)
  configure(settings, agent, remove)
  if (!remove) {
    await seedRules()
    const ignore = Bun.file(".gitignore")
    const rules = await ignore.exists() ? await ignore.text() : ""
    if (!/^\/?\.lint-anything\/cache\/?\r?$/m.test(rules))
      await appendFile(".gitignore", `${rules && !rules.endsWith("\n") ? "\n" : ""}/.lint-anything/cache/\n`)
  }
  if (JSON.stringify(settings) !== before) {
    const temporary = config + "." + crypto.randomUUID()
    const mode = ((await existing(config))?.mode ?? 0o600) & 0o777
    await mkdir(dirname(config), { recursive: true })
    // Reserve the file privately before writing any existing host settings.
    const output = await open(temporary, "wx", 0o600)
    try {
      try {
        await output.writeFile(JSON.stringify(settings, null, 2) + "\n")
        await output.chmod(mode)
      } finally {
        await output.close()
      }
      await rename(temporary, config)
    } finally {
      await unlink(temporary).catch(() => {})
    }
  }
  await removeLegacyLink(agent)
  if (remove) {
    console.log(`Removed lint-anything hooks from ${config}. Rules, local data and cache exclusions stay in place.`)
    return
  }
  console.log(`Installed session rules in .lint-anything/session/. Review the hooks in ${config}, trust them in your agent and start a new local session.`)
  console.log(`Include ${config}, .lint-anything/session/ and .lint-anything/examples/session/ in version control for new worktrees. Hooks use the local installation first, then the primary checkout’s package.`)
  console.log("Hooks send prompts, recent excerpts, operation summaries, results, final messages and rule summaries to your configured decision model. Reviews can also send examples and cited guides.")
  console.log("Hooks keep private session evidence, feedback and code samples locally. Session text, file paths and code previews can include secrets without redaction. Keep sensitive information out of prompts and selectors.")
  console.log("Policies run shell commands and send selected items to your configured model. Review them before use.")
  console.log("You can ask your agent to learn from past sessions. No historical import runs during setup. Approve the checkout, dates, exports and sharing your messages with your agent and decision model first. Final replies, operation summaries and outcomes require separate approval.")
}

setup().catch(error => {
  console.error("Setup failed:", error.message)
  process.exitCode = 1
})
