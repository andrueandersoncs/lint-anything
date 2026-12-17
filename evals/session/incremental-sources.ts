// Earlier studies predate selectable cohorts. Pin each recorded and revised
// source pair and verify the original ordered inputs and outcomes on replay.
const revision = {
  source: "0543a910c36a3aaf3dcf0aecb4b628a184eb3df70304383d105ec7fd92f2794b",
  replay: "4e281395b7bcc7e51b6fa8d112353101d2476cd5048bfe79e9e18cdce36b1121"
}
export const archived: Record<string, {source:string; replay:string}> = {
  initial: {
    source: "fb62c12731031c1d0ba4a508a73727df3ac5c6bf905de917494a585d684633c9",
    replay: "9f63cd7a9833f92ee26083b89831089e95b569a0917f3971a70fe25476635427"
  },
  controls: revision, regression: revision,
  holdout: {
    source: "38ae800d41d5ad84e27e00bca0dd355bca9b5af176199740e2391ed8da4524e9",
    replay: "231cde0cedf97ba24ed33b819c9da7e008b98dc2161d6eb6349823dd8bd0d636"
  }
}

export const diagnostics = {
  original: {
    misses:"f0f48a51534c9132", directives:"2119321a732b0022", membership:"142cd150fb20e929",
    planning:"53eb4324160f96e8", remaining:"53eb4324160f96e8"
  } as Record<string, string>,
  replay: "ad5463323d50d338"
}
