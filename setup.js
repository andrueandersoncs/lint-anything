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
// Replace known unmodified starters in full so all paths use the current
// syntax, including interrupted installs. User edits always take precedence.
const previous = {
  "la-test": ["X79MD8rhxr8s/caIyqNffI9qOppagjCBwEsMslhoMMU="],
  "cli-tool": ["IA1hPtq66bZhZsYpClxRrevzQmmYNTRYqcLEanVv1po="],
  "condition-11b4bb61255a9f66": ["5cF6nzq+WU2VQ0G7LrZ//5hujGJxV2SkWo2bTzUfNbI=", "wHyaDebwZrXtRWLG3v7L4G/WiyOdaOSn+f4fCjBX/4M=", "NPfJwGk1b0UcYTW2lSCNmJdkx82bmFKDfc33SlqCOxA="],
  "condition-5f982457783d4269": ["+gXSpRVejeX3MlXGdlsQtxEonYGlPn4QYL+cYfMszJU=", "FPQrKCJ5BaBHCHB7cZykLABn1tM6FoGMCBJB2UGzg9M=", "T7zrNkpFAdOOEKswprOAJ8LdxDnW7JXwm9RZOU5iRSs=", "0glhtnDQJHOXVOOIKjDaYbsCEqzQrp6YsbSFoPpQwpU="],
  "finding-count": ["B1/Qt+MDvOCgqsxdavgfzvQ5ZbD4irbL84sqd3z0LdA=", "4bFK8T7GhfkgMjwpXvuH8Dccw0w7Re5eAxHCdzpvRi4=", "7sPQgEMC4Vh0xMFv3SmDuWBKyym8v7Jl4SNdL2bL+cc=", "ZCjBqb6+NCvkVizbNa6ro/KaXLaYTbxI0F7yMI44F+g=", "qrAdV3q3R2gd0sUSl1KGLEbpo7eAq0SHQtTX1RpcxLE="],
  "finding-diagnosis": ["vu0cVJKgsyjqKtCxzqWa7CC8SZiRZH40BJoRm6VoyYc=", "i0UHkiHnj1JjAyKXANzGAlygvPJIqy0nz2sSTnf0kJc=", "bCI2pv3zwvsbZCV8787HKJfYyEhxcSWJk80AzxZ/Pq0=", "Nu//0fzI/mAaj/fNJw98WSRCvaxlMbf4e4r165ThH+s="],
  "finding-pass": ["9qdlncpc+dBGT8gNokTtR3pIZ9ReekYYVaot4I7tk3M=", "2KFWMKiwZ2ripTtlnl0QdGFHrUroew3CrLVRarBjb8I=", "yOLOSCf4Kl+I7yZ+LySnsV7f93x0NwLD+1l64O+DtXs=", "vokeyltYhoJZZtI6EbtclAkwWnc6VNg2ioPn1PT6e/0=", "cnC0Rr3YSi05E9XR1+2kRcPiWin3XvknGZMy6ynrGmM=", "Q0q3RZAEEhJREPPLAdBlB/gwZ3tVr/LhdLXbnjltvG4="],
  "finding-reason": ["291UtQf48PTkFePM5/0UaytkRSl0S0xWwc80WpWluKQ=", "RkNpivOlt9iMa0+gNHO5jLr1/L0S6lU/Z+0UTqixKVw=", "UBqLBUCIfnnETpO2SA+W0a0NvAziNJi1nRdSJaBbb+g=", "nrYyOUhFDmH+FwTetLc13wzfrgXf96Jb6aVTyymdK7s=", "PPrt6k5WIvfenWgqBaCjY+29u4i6twU+XjJhniDzK0w="],
  "finding-rule": ["NmOYSLK8z29MBI3XORDqZerugmBnEcwvi2trlRE7hSw=", "kqUQl2myNegcKjlouD40w9IzIyGpJHxAmijV7RoYA8A=", "/CR2mdGHX9euG95+NwSNIEEbAcEWfxyhivFjme7A2xE=", "sIJomHRiBPHINU0gD70ezBiJNVuqQVDWDlgWeL0hPQ4=", "r5iuku0xUmN0bPtmsvIdsRtOvPGk/095ktxt9O6RtQY=", "X5v3cHH6Msda52z+9P97ybmzNlzwdPaHu+EoZmnQB0k=", "zBzvftficrvb9P2OY23+Jgt4hT17uSLgbEpCIro9PYM=", "J4fga5uDXkcdwGXdlsCdfyymMoB/ZmEfyd7V4EMgxQ4="],
  "guide-one": ["Vg6HX8iNlfe77Yxdmu1vV4+u4cGL1tBwjGfGiXvs2FY=", "cTtPQ+h069bUOqCExRpX8wNoLiKzFXed2L/VkPkI7VU=", "1I/CXW9Y4xFec0XnmD7vw2IG/cAIMRbH7Xc5lWM9Ma0=", "Kce/cejnBPy6opZXog0aHji0nUzsUovOsV09Y9YTaw0="],
  "guide-two": ["++TqmtoJhcMQgNo+1ka2fhgj2SgPaKfWwRnLbyK1Kh8=", "PtxhpGa3+aWH1LbxN9QBSLl7vZfOF2P7K/UEbOM+XLg=", "oY6k7DOR+l8mYuNK8zop7242ZLSTjaghEGu3oR2hIEc=", "xD4V1G0FQvhKDpgrt53NdxPib4SkABXz7iexdRZtlmM="],
  "guide-zero": ["BKd6DQkl00ufKoAAMkKrkH5Agk0Q81HTl/lcN2S+3Jo=", "K26LRvi/mN2ddFjmZNLF/ygfWktTlle5/atcFwwhnOo=", "+4XL0jQUNB0rlixWgd2ven0qFizDAqXr2/JFCHaFSmI=", "EsIwsGrQ6qTXKIfh3nYcNq0/u7nfw86f5Ob/wRRL3Hw="],
  "history-evidence": ["Bf+Jh6TCj7khtENzznDquMswLHZiKP8Fojz9XPAVk1A=", "veTYAKgMoSCJJdiJgC/mC0qlJU20SkrRthHRvp883qc=", "igohbuu46CWP7OpYj3BuL7rC/yCjzpSfYtdukUTmQks=", "bCcAEDtlznh30i0tJNkqDxbQ0YS/UEoy2r7fseoBbF8=", "8aDdhsg066bTDl5bbNADCdJYd72b23vFPxEZIWq9lk0=", "QtyvW2WDni9GD0Tn1hI57tELyZN9bW34DZgCLB3BFFk="],
  "history-source": ["kVqdVIYKgNZ8M5bPjoJMOPQ5Ct4+BAS0ZnHuQe2Su/Y=", "GncPtNr8vCFEk6qDdFipARm0/+y6Fg/6+d9FzusXB68="],
  "history-permission": ["90IH0AisWkMfx3BFVFh+FR7i9Ce5CwWgmdVUWBB1Cq8=", "mA4e9XEiV3Of2tTOSx6VD65cOfF6oYq4017M6x7GJH4="],
  "history-learning": ["uLVLJavz4DmQOGXE6yiv99XGCsR4btF4EfJQLaTRU0M=", "Af9eOJF5Gmdjem9ftzEAi5/Pc7Uw8yzLtSeSmXo8RjU=", "IvD2lg2pjfdF5w4urMEm1amqG/31H7flMQWTimV0Q7o=", "Pzz3cBOGKN6rv5As+b08w6baYg09vCb3C8BB3ODMGnc=", "eBPNNMxlkFfjbZsfP17yb6RNVS8u0HKLqfq8mK/0VK0=", "MJWWUH/Bi1K/zaAUsRrblU47jirayzXfoFz6A0FzzdM="],
  "history-order": ["Dre5Dwf6otbe+rVbAHSzJOrXaiqoO+xbWtvNx3h7yOk=", "Nej/We65FHrTZ4Hkn3aSsXKKmQfK3Ouj9aqGit1k/BA=", "/3+EFz+eN9mQQYNpUQQzbOgLCrYysohV3F1buUZE/qw=", "4gAHMLVoK4tZ9EiaGTyQ42rQ7B1nM0pRnJk1Ieog/iQ=", "iPwDwuFWxwiwSo4ipyCIkWTV8Vylh1tKWsvksf82JMQ=", "t6RUFKPM5J3+ixFkuej3X/A+Y0/qKw2N2lvquEeSm34=", "KXEm9MnGQF0w1hP+ykbmth0I4pUrUWu+PWFkiXLDo/A=", "jxggshVFaa7nqBxBCXg82ud4eK7fJ2M+UNsbHohPJNI=", "FLDQ/GgpcX3bWLST7MqCnVbKKARTsVKBv/WamEKdhbA="],
  "history-scope": ["dseNa8cTY55pYr3kRmXD27ldMDbJafoeJckDVjq6Urc=", "qDK/lDXH9Kmj5lTAcyaRdvOeT9iLTDNDPu0z/juWc0c=", "W7cg24vtovnkoK7KZRe/QhmGiCodmMupxhOLlqvoaBw=", "5Pi368eb5sD3+on1fN6/QEiGhkLIsZb0oBIccUNfj4A=", "AfyERLqK5hMqDS+ZLAzZF4OL9UmbIculCTfMMgK3PSw=", "BRDo1mQk7vIhBppCmJgtqmAjWUMOV3lD7mjdO5ovjpA=", "RLlFc3Ab0eku+BuaNl7m+ATdKiRyGXzU7KVlz5m2/aw=", "58FbCyFvIunQNCz4DYO2Xa2yPQF8+gjk0WcErJlfYNo="],
  "la-author": ["qFRz+AwZ/Y0lRQPqRyuo1bvzamMWdQ0JlDPyD3MjKIQ=", "Ob5A8sh/5q4D4XgYibGkbH6S9VeeXciNIuYMLauCpMQ=", "iXc22p+ne8edmC8VleZ8uaWSInBCeS1bpOKXb7Zplao="],
  "la-capture": ["PC79oVoBS29e8dhDZRqgE/6beuV78zYRB9bxyxStIdw=", "lPXqeqaC6lArcdiVZ4kboL6EWmxqDifYva4FndGmTFc=", "7C0ehUgcAtlnxwCdIsMUqW/9NROYYDBSuN1+taST/bg=", "eZmUY/wvP5girsCElSkz3mf381ncHjbDEHVrKr0tlxk="],
  "la-confirm": ["yk45Vcfi1HHQ7bRnHB+vKN9i12HbLA29Zt3RqUXQM5w=", "y58sLhRoLORf/GUV5xO2InnH9GZQSkb21pOzb3mlB6I=", "C3FZLpDLr3HE4ekMAufqZ7uz78+KwUb2OCP7Hxf8kZA=", "wH1AeNmpllcu59cdky0zjn/dDOtZvp4/4YZKzyadaSY=", "6QV8phxVk1wZZg/6EWvhzgS8SaYpDsQursKt8dekYv4="],
  "la-consent": ["xbeUQFQMIMtjdWRDXgla4TR+YgnrzWESyZp9m3kHSbc=", "QXY+BgocVs2K+vjYC9JPuPhKY0a/iHvhYDR+brCDWbg=", "OJnPYMlJz1oYH1pzmh3KueYDOC3SXQI08OUEELUScmE=", "89z7vLdSA1wBgXk96RgZTZJIiMRI6P/7D0xLsc798ck="],
  "la-dashboard": ["zLOqlvRce5cXWnONcQNHa5/HPIaMj+6WMlsd7GN3qTw=", "ObnI/A5s3+JRhRi+tixDM2kFS3j9Zv6SWkh4o1IQMz8=", "N08hjz3ORDDdddbUqyHqWa4KHJ6fB4ILwevYN1uCFH0=", "wCj7eDG2O1E+pjoPHcaprC+P3MqleFqx0oZxMaw0wf8="],
  "la-feedback": ["yDJtObZO5LmyqtLNbqY1fX0JAFMy2Wuwl9YX4N+9lEk=", "TXbIdDStyMHIwm0DLLDuZ9R5G92fzF6EbiFG2p1KJSI=", "ipKagqqvsyBaaAimJy0DVzfty5MpXYdGCzYMXbMGhzk=", "KGUR2ebELezxZHqPT7ubqplgETgv1seSiD5M9lCbUQo=", "w1cUluRbjUp8m3RAa1jNpf1GX2REqPx+xXGvWcgM+ek="],
  "la-files": ["2X/jDUw7NX9ogDWXYxYsa5eYIf0AdwNXsT1p9Qj/zJQ=", "dPDYwGVgDQOJFkM7FJdgJqG9nhbhCu9NmjZMlGs/Bzg=", "eKTxYHRW+8k4O45I5DA4ZEk16V7T0tUw1x4zeVruqEU=", "SAiXHq4TbnvbmvU0PglBqfgcsSl4fe3wlpFVip1NLk0=", "1sFbIHyTeNKk6VweKDfx4On2QfCU97nNbA9GabrSL+g=", "4TeEtwH380VO4G1mmX96ictPW+ooW5ApiAlbO6y6XaQ=", "ADRAKVXaiVxKcBLsKHZ7k1M0/lTOkHmmyOgq91i7LjI="],
  "la-finding": ["GZcJWcjfZaPJxSA+WlfYfl4nzUUexw0b8FSuoDU/UMI=", "XSIewKw7tdMSarb+IAW+MH7hMW1NNv9vZ5Zv09akznY=", "Z8/Y2Ua26iW2jFj2PkWEsYpcz66Mq7ucFJPC9oug2ko="],
  "la-guides": ["ADcF2hDyDT41rt7s1KLHXkeBjQILA+VW0EB3+szUvEo=", "Y/sr/3HocyNOOBSx6tuwZ/UPBYdR9VllJNLvkBb+PVM=", "OP1kQvqQ/Iuzj7nRv3yGCvjRMhl/svqzWhLHsn+zq6g=", "BtOKwbpdYu6zo5d8ZVnMHBqNeNoustFMniU3hO0wxus=", "fxFylONy9jLshq1m+2y+arvkok8MulcwmlEVjmA2tvQ=", "+JQo0dB2Vk+71n9Hemn4UwNMwt7CR5zH08wr6zxZRDU="],
  "la-inspect": ["t+4UNZjcCX183eu+w/ABryeJbiZJ254iker/9sB1GxM=", "gJTeFgrWNYBIiTQC03yY6FVw9VPMw0t8SzEbRJAb7go=", "MJjkm9s6BuAQ2g/uj41PeRG4e3gDu+aw9O15LZSkr74="],
  "la-learn": ["w2iv3QQfvJa5hfnPFCPpKnGboMySnkyYYVydVBhZo+4=", "TsVneXbecHZDyzJ6kWK52aw5WAQ8AgeP3gse8ugfh9g=", "0oI7v24assrOtrdBZonlSQ+aI0kP03WzUPBJqjfnAEU="],
  "la-live": ["baTuUxlJ3PJ79OmRxLCi50LHVlEhCetFlRObo8yu+X0=", "LbzjZ0c/TZqxOtevJ4USPXMKWgxs+1I8j2LjyNxfzBY=", "nkxdzeWRwSCI6RdN8MxqvASKUwbTYp125rPAGwQTrJI=", "wP5sjbEdjv8WU3i5N+RMG/9mOJD9vVLegPTcksTZtzI=", "oPEOmtUY9KKeh7qNFuOiIjYInc+HX1PPpMXacxWoPAw="],
  "la-recovery": ["F6jXatBL2O+qlVFhlJQTXSpU5h0LhyTdSnr3heiBFuQ=", "m4oZLRNkzUlNSgYWteG/hajar1LRALCofcibq/Hll40=", "dIerc4RNuRq0pb89/A6dUqAUqYJl8q5x9ASS0hCNAMM=", "VFJm3PoRRiOoiPBUHkczm8pWBgCxeE4/YXD8hSmSq9w="],
  "la-replay": ["vU4n8AHCRKb6kL4gkQLKUoE4SYMzVm1wMwIcQgGdOvc=", "m98ib9orAXQGXqBER1wVQxvWgbEz+nQsxJQpvWEGUNs=", "ne4/zQ6RdaAHkNLRf5llS6z54fovCaGNARQZmC1RfSI=", "sizl/Y5F52iJZWnZtDva2PuO3DZBtD9qeI192h1yTAA=", "bKS1TA+8waPr8xlyMNrAtsYOcUv9vSqD7qvFXiOOC6A=", "WiA73qiUd7Xq7ju7FxjtXcmQo7W9UwlIR1blNKllcYc="],
  "la-run": ["+8+A4FNfvqU6gpwBLW/3xjsotIbMFhepy6NNlsr3K+A=", "oOPwO+pV5BfxTAzvtV1XlawjMKrHV36vT4AP3l2pmn4=", "qCLqtX0bEGlCwCInGuBnmshiRZtr0+OG8F0xzH5xu/g=", "wco3IwlXwy7Hwj0bRQo8/OxLyuX5MdvJDlX7YWiI2Jk=", "azzsmciZJeFTFjb/aeZPHfGsDhYydnLCfhHdirs4kio=", "H3wyhcO7Xe/63l3WsinZ1SJ9e9BlUagNAJPK2PV9PXQ="],
  "la-session": ["/hDofJ4zFFSOhYpbkXk5qbv1KUMkV5mXZV6GohiipZg=", "VhPTRt58wHPLXTWMr8C26YFDZ8m0YS2TeBMQZp7Wdos=", "buXjL0QoshGelmjZfTXEDsRmfIgP5J4TvIeEryME9Po=", "XDmowWNB7wzh3wqOhG89OK1cxY3SGKWU9pGcvNEKzso=", "+pfF88MQECBnzhWoGDHanOKeCFQjepKGtpo+uqvyHk0=", "dgosirtO+ursxJzMMXQkzgMkiKLuEfDy9ov4cBzks5k=", "V/pZOC1iloMHFVZh9m7np+TiDjvjZCgpQXbngKYyyB4=", "phVWEUBOmHqYpMgRhVZKhC3RvBKKjB0FmPKt1XkBPhY=", "WZTcKqmHilGsIFERBG+fvwYvQG93l9bkb50oWeD3/YI=", "sO8UwzXPXTT3GXBBygX40Si2eu0HYmrN0NMcsOpPeeM="],
  "rule-authoring": ["JDGRc5xeqfa+fnZffowqzV0lL7s6hol4ooxAUm46yaA=", "972TejXvrRHUuBDC8yJVctsvoTpma6PoTMpe6TcZIjQ=", "/gO7N3VNkcBoM76rZPQfy322I5c2Xwo1+wHe0Xjurlg=", "koRJtQB83q9ZHSoOP1n1BxpAxaRNqiFr8HHf4vERjuk="],
  "rule-false-positive": ["3pcuo7HzeIAXySXjiBixtUYGCyi/chXeH0fXYhDzYX0=", "Ju3YWvsNG4ZllTnqRTpdHhHNeS+bP4UwpcTMLK8KcT0=", "863oheuX4m4CeOUqmrsday07N/pWqW3ZzIm2MHsefG0=", "J8liJCIP4bRbOxgtrQWns5MuM8dA1Cum9UPrLjvPdqY=", "kGPduJNUGr+cH4NA6EbpGWbZadN8V+ZK2rssYZFEYO8=", "0eGM43abJ/AxQzUSItI3kRaBOyfJ24/+Y2Gof9zrdbo=", "jfyAJs0gZDd/xZdtWr8bQPTLa3Up/5nV02LmUqHX8zY=", "je31jhJoPSmCgmP7EqIGHJT9aMG2vYKIYiMwTT3VknI="],
  "rule-maintenance": ["Nt3laQh681i/6JAzsUZkJt4flixEhW8DksPsH62fsio=", "7YLMfeGd+mMkymPAj5i2/C3RiDF07gtiP0A0Dix3+RM=", "MEZ2m463X+ojkWIFYWkpB2uEThJ3Z6DQC3p8kn6fzQc=", "XfyesYacg/BptA9aHU+kWFnG6jQp9bRey6gatQ12Ey4=", "HwK+vpR8RxTlXgiejzrypjMp77apfQB2KdRXj6P4l9E=", "99YV6h/nFuxsr54MQqNGBWVuPBn/Z9IBm/ZPPYvBnZ4=", "9MJLBqfP6SJ6WmtbB5eo2HV80ig2tDYqpu5090cfagg=", "enOHdjS0QP0LeSGcVODANHxqJP63SIzRqdn4q+qYXOY="],
  "rule-optimization": ["874R5otfmbln0SYjzkQ0O8fb5D5tUDrEDhPKgD6EJd4=", "115V/ceUZyYVOk7Gz26lBpylmtppjNSoZJArBFCWeaI=", "UWIIL14bury9ib63FIMECNPGx7K90S1LF9mxOFxMAUg=", "QwMVhOgLZNRcgq6IsZTu+zqcLwcNRjndfzEIsry9znw=", "Vo9q/XcfUe6digYaFr6Rl2CFf+Sf9q02CYub+6fnfW8="]
}
const previousExamples = {
  "history-evidence": ["nvKH5kE0cQmJn97e7PMuJuwIBp+s9s3l54dx8fQc3Jc="],
  "finding-count": ["sKaWMckHOeDdRGJ2pJpyBlpxb6M085X6JGwY8qAQxJg="],
  "finding-diagnosis": ["sbCvH2ftW+p7sB/fvlmTmnUylNRzIuDv6T/DL/d91lc=", "TXL9s/h62zJ+Lh9Dq3PIN15dHJNolIs5bgdDMQ5UqBc="],
  "finding-pass": ["LmZ3//eYlD/jroRLU8lKaEZdx0uRwRIwKu+pM0rB91Y=", "nzX4qKQVqlQ6MeslMitLNp6kwXbixMsBqEnpA0cZLIs="],
  "finding-reason": ["hNpwv+8r8BVBvIwZsW07DhV0XSDF229UUh6YeerOH5w=", "oSyFAZyVU86CAshWaT3HsiJTT8V5+y9vZOViONF/KMs=", "PCHHbGBguEi7j04RfsrOxp8EIHzPs3/p0xLKfTDC+4M="],
  "finding-rule": ["KTFlHvUFhiFNaFk3anr7JgDajwk8E4+t1enQ7Uhr/Jk="],
  "guide-two": ["HdJjeK0/TI3N2OMvFmnm++c4vyJ1XaVm/75bkME1r8Q=", "uAdb12zyEVQ0WiysSOk4eTmSRe/rKRNbhwKvwoSjc0o="],
  "guide-zero": ["8OHOo4xpUKntR0YeqLQIiZEJ9KB+8kFmJ7a+x6iVmus="],
  "history-order": ["SS/ZSqse4ifQKZ7UkAlgJRSN4uQF3pXK2u/QJYB/cRA=", "mnc/FOse5FPmK8/UOh4xIOAlVMrGcGic3AezeW06T2g="],
  "history-scope": ["/Jxfy/TJ9mcoRzlEWDCjLRdvZ/SAznRdjjphXfFfPu0="],
  "la-confirm": ["2HvYRE8JRNTvKIoE7VAZ1jOr0BBtpnTXmg+sY6Ny3xk="],
  "la-consent": ["R1GsetFkEHDyTJPAO/RX2vYESF2FHTc6VV0Ru8MHy4Y=", "/i/b+8wyhFpkVANpKbD3kEPKssDAXnDMzqImIvx5CbM=", "uSyu5qKXAHo0tNz4+7/8ej3qiEN+asUu/2a6fTagmlU=", "IPiZxsf+KH+wmMzpdbAYVuXMug6nHAjXo1Su1JvhT0Q="],
  "la-dashboard": ["C6kagYAhePk/qfVr68bC8Az35/2FTu5U+etZNUbY494="],
  "la-files": ["q6voe7g9onAgCSUXQerqkxsMyHYAZZgqn1jPNQ1P/S8=", "IgfWRmRm5i9wT3ixmtfgki+jm2pwxi1ID2fj6zj+iNI=", "EypjBtQCVwKVBNUFGLRuPyu59V88GAuG/oG3LdMZsRY="],
  "la-guides": ["KBXU8VP02noraZZ8hDbSLsn2c+LXNkl/j4zCHvlbx/4=", "orz6YR7CtXJz5moX2uRHARb+GXJ1d90MNRlsiv72EIg=", "/5uR+SyIFKHJIWDciYbxwtvSzWN6jrnQneYW4MEtrJQ="],
  "la-replay": ["1IKsqwL+UjIZSkVewBK7LrJOm6swMFsP8ofcPVnOI78="],
  "la-run": ["02w6dBlT92X+9u4IijSbrN7nRKBqIA6JtOQBsCAqzNk=", "dP4qD8fewSUUOLs7VZhk8/Gc82D2n12ZTvPhRMzEEso="],
  "la-session": ["hEDUETqVGhqDJYd81A10kjMR/KyRNPXBY+CuP0LWWqg=", "eDnj5+tFBRTYoO8doiPGyrsGxZSKan4kKiNOk8LmYVI="],
  "rule-false-positive": ["tXZ7Bpz7hM3D4cbyY0Bocs38N9XKdaJONtJg7+K5MG8=", "s1ez09baty6RZWN9XW15Fg1rVe7gX2awQgZPqUXIchE=", "PTUvmVt7x5dFn5rXQBzNCJloXPLN8qTXEClgaBoXArI="],
  "rule-maintenance": ["gefSlM6vmA+9D/lTCpzqDdXD0dECc+Ep9FCR/yD6nj0=", "KYlS5+AEwMOI/L7GOWJ/dYLuuqWeZKe45DP5jXJ7vRE="],
  "rule-optimization": ["TTJQIOiGkkj583RkbP6Mss+AAhwWltHJ5hRxcruE8po=", "/QqxWamS+g3iI3w+KriyHrouTQs8yEbmguoGPq/9qsw="]
}
const digest = bytes => new Bun.CryptoHasher("sha256").update(bytes).digest("base64")

const frontmatter = /^---\r?\n(.*?)\r?\n---(?:\r?\n|$)/s

async function planExamples(name, source, current) {
  if (!current) return { contents: await Bun.file(source).bytes() }
  const id = basename(name, ".json")
  if (!Object.hasOwn(previousExamples, id) || current.nlink !== 1 || current.size > 32768) return
  const revision = digest(await Bun.file(name).bytes())
  if (!previousExamples[id].includes(revision)) return
  const contents = await Bun.file(source).bytes()
  if (digest(contents) !== revision) return { revision, contents }
}

async function planRule(name, source, current) {
  const id = basename(name, ".md")
  const contents = await Bun.file(source).text()
  if (!frontmatter.test(contents)) throw Error("missing packaged rule header " + name)

  if (!current) return { contents }
  const bytes = await Bun.file(name).slice(0,32768).bytes()
  const local = new TextDecoder().decode(bytes)
  if (local === contents && bytes.length === current.size) return { unchanged: id }
  if (!Object.hasOwn(previous,id) || current.nlink !== 1 || bytes.length !== current.size) return
  const revision = digest(bytes)
  if (!previous[id].includes(revision)) {
    if (local.includes(legacySkill + "/") || local.includes("references/"))
      console.warn(`Kept local changes in ${name}. Review retired package paths against ${source}.`)
    return
  }
  return { revision, contents }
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
  const additions = []
  const unchanged = new Set()
  for (const name of paths) {
    const source = packageRoot + "/" + name
    if (!(await existing(source))?.isFile()) throw Error("missing packaged rule or example " + name)
    const current = await existing(name)
    if (current && !current.isFile()) throw Error("expected a file at " + name)
    const plan = name.endsWith(".md") ? await planRule(name, source, current)
      : await planExamples(name, source, current)
    if (plan?.unchanged) unchanged.add(plan.unchanged)
    else if (plan) additions.push({name, current, ...plan})
  }
  const { orderFile, starterOrder } = await import("./dist/scripts/setup-order.js")
  const current = await existing(orderFile)
  if (current && (!current.isFile() || current.nlink !== 1)) throw Error("expected an unlinked file at " + orderFile)
  const bytes = current && await Bun.file(orderFile).bytes()
  const source = bytes && new TextDecoder().decode(bytes)
  try {
    const contents = await starterOrder(additions, source, unchanged)
    if (!source || JSON.stringify(JSON.parse(source)) !== JSON.stringify(JSON.parse(contents)))
      additions.push({name:orderFile, current, contents, revision:bytes && digest(bytes)})
  } catch (error) {
    throw Error(`${error.message}. No rules or hooks were changed. Review .lint-anything/session/ and ${orderFile}. For edited starters, merge your changes into the corresponding files in ${packageRoot}/.lint-anything/session/ in a working copy, save the result in your project and rerun setup. See "Upgrading from 0.13.0" in the package README.`)
  }
  // Publish new seeds exclusively. Recheck an old seed after staging its
  // replacement so a concurrent edit or a newly introduced link wins.
  for (const {name, current, contents, revision} of additions) {
    const tmp = name + "." + crypto.randomUUID()
    const file = await open(tmp, "wx", current ? 0o600 : 0o666)
    try {
      try {
        await file.writeFile(contents)
        if (current) await file.chmod(current.mode & 0o777)
      } finally { await file.close() }
      if (!current) await link(tmp, name)
      else {
        const now = await existing(name)
        if (!now?.isFile() || now.nlink !== 1 || now.ino !== current.ino ||
            digest(await Bun.file(name).bytes()) !== revision) throw Error(`${name} changed during setup. Review your changes and rerun setup.`)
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
