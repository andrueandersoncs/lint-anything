// Keep the ledger source bound to its own reviewed revisions. The last pin
// in each set covers tracing. Fixtures enter as normalized events,
// bypassing the Codex envelope parser but still passing through state screening.
// Replay must reproduce every ordered provider input and outcome.
const revision = {
  source: "0543a910c36a3aaf3dcf0aecb4b628a184eb3df70304383d105ec7fd92f2794b",
  replay: [
    "4e281395b7bcc7e51b6fa8d112353101d2476cd5048bfe79e9e18cdce36b1121",
    "6f65d1bd66abed4429e68e3604523d5725db972243cee8c251dd42c208ca19a2",
    "5d27aebfc7a920dc5be962fe7f3675ff7029e956291a311b0673e6bba4b26d5f",
    "39b67858fb0e7d8ddaa736af1609ab4b5bde71f577808fd9d591ae9500f791b8"
  ]
}
export const archived: Record<string, {source:string; replay:readonly string[]}> = {
  initial: {
    source: "fb62c12731031c1d0ba4a508a73727df3ac5c6bf905de917494a585d684633c9",
    replay: [
      "9f63cd7a9833f92ee26083b89831089e95b569a0917f3971a70fe25476635427",
      "508abd4c7b1132254b1c280a68008270b0ec77423756eaf6b103ef8aa9ce1cb9",
      "1c570bd7b40a3f76f45c1c3ae9cbb992bfea05e5171fae8e0dbaf42667dcdd4f",
      "efae1b39c483dcf49eee12d9e717c9bb7aef24870dd6b52bab0faa46f41a11f1"
    ]
  },
  confirm: {
    source: "d812a3038af0062c0b60893da22c33af9c180912b1fa03df65f814f679901540",
    replay: [
      "4465aa187f0ba3f9350e0698abf79eea7af6efad01cb47931bf0e64ebfbd0d32",
      "8f8cd53304437ae8621d7a8f3c6a98680f42941e4419ec951e4d0e14571cc59b",
      "de8948954c2ddb947eca1cdc03c58e1b79265db639f077016c861df828e21e78"
    ]
  },
  controls: revision, regression: revision,
  holdout: {
    source: "38ae800d41d5ad84e27e00bca0dd355bca9b5af176199740e2391ed8da4524e9",
    replay: [
      "231cde0cedf97ba24ed33b819c9da7e008b98dc2161d6eb6349823dd8bd0d636",
      "9189ed384690cde9c6f7783f6d7ccab9a0d3a11072767a8f81cfc11e8a0031cb",
      "c756415d69ffdbb327a636a2a4ba0d3de80438c9693d64b99c17f6f2322ed30c",
      "ad21dd793f6fb4b175cd82922110229e3a58ca8404beddb193917cbb652b700c"
    ]
  }
}

export const diagnostics = {
  original: {
    misses:"f0f48a51534c9132", directives:"2119321a732b0022", membership:"142cd150fb20e929",
    planning:"53eb4324160f96e8", remaining:"53eb4324160f96e8"
  } as Record<string, string>,
  replay: "ad5463323d50d338"
}
