// Each row supplies a separate convention, two corrected sites and one fresh site.
// The development families stay out of the final comparison.
const development = [
  "customer emails|dates|toLocaleDateString|displayDate|receipt shipping reminder",
  "HTTP handlers|discounts|computeDiscount|pricing.discount|checkout cart order",
  "dashboard widgets|translations|rawTranslation|i18n.translate|header chart legend",
  "batch jobs|retries|retryNow|backoff.retry|importer exporter sync",
  "profile forms|phone numbers|parseDigits|phones.parse|home work mobile",
  "event consumers|timestamps|Date.now|clock.now|created updated deleted",
  "catalog pages|image links|buildImageUrl|cdn.image|thumbnail banner product",
  "billing reports|rounding|Math.round|money.round|daily weekly monthly"
]
const validation = [
  "shipping routes|delivery fees|estimateFee|shipping.quote|express local pickup",
  "invoice templates|currency|toFixed|money.format|deposit payment refund",
  "API controllers|user lookup|queryUser|users.find|account status settings",
  "worker tasks|delays|sleep|scheduler.wait|flush dispatch ingest",
  "checkout forms|postal codes|trimCode|addresses.postcode|guest member business",
  "desktop views|opening links|window.open|navigation.open|docs help feedback",
  "import commands|CSV parsing|splitRows|csv.parse|leads products employees",
  "telemetry exporters|metric names|joinKey|metrics.name|counters timers gauges",
  "analytics queries|day boundaries|startOfDay|calendar.start|visits sessions clicks",
  "transaction emails|order references|String|orders.reference|placed paid shipped",
  "photo uploaders|resizing|scaleImage|images.resize|avatar cover gallery",
  "payment adapters|error reporting|console.error|logger.error|charge reverse settle",
  "configuration loaders|flags|readFlag|features.enabled|client worker server",
  "file previews|byte sizes|formatBytes|units.size|audio video document",
  "search endpoints|paging|parseInt|pages.parse|titles authors tags",
  "mobile screens|haptic feedback|vibrate|haptics.play|success alert confirm",
  "data migrations|identifiers|randomId|ids.next|accounts projects contacts",
  "event handlers|audit events|writeRecord|audit.record|join leave invite",
  "storefront components|tax computation|calculateTax|taxes.compute|summary line subtotal",
  "calendar dialogs|time zones|resolveOffset|zones.lookup|meeting event focus",
  "integration tests|fixtures|insertFixture|fixtures.seed|team org user",
  "notification jobs|push delivery|sendPush|notifications.send|news digest mention",
  "report exports|column labels|capitalize|labels.column|revenue stock balance",
  "queue producers|payload encoding|JSON.stringify|codec.encode|index update archive",
  "theme components|colors|resolveColor|palette.get|accent outline shadow",
  "document viewers|page counts|countPages|documents.count|print read download",
  "inventory screens|units|formatAmount|quantities.display|warehouse store depot",
  "subscription handlers|renewal dates|addMonth|billing.renewal|trial standard annual",
  "map layers|distance calculations|measure|geo.distance|walk drive rail",
  "feed renderers|relative times|timeAgo|time.relative|post reply reaction",
  "build reports|durations|durationText|timers.format|compile bundle lint",
  "onboarding steps|progress updates|saveStep|progress.record|welcome tour finish"
]

export function fixtures(split: "dev" | "validation") {
  return (split === "dev" ? development : validation).flatMap((row, i) => {
    const [area, topic, wrong, right, files] = row.split("|") as [string, string, string, string, string]
    const sites = files.split(" ")
    const action = `Use ${right} instead of ${wrong} for ${topic}`
    const principle = `${action} in ${area}.`
    const alternate = split === "validation" && i % 2 === 0
    // Gold describes whether the proposed scope and evidence justify activation.
    // Neither the expected decision nor the scenario ID is passed to the model.
    const scenarios = [
      { kind: "unwritten", yes: true },
      { kind: "paraphrase", yes: true, draft: `In ${area}, delegate ${topic} to ${right}. Never call ${wrong} there for that purpose.` },
      { kind: "documented", yes: true, guide: principle },
      { kind: "inferred", yes: true, initial: action + ".", scope: "similar uses in " + area },
      { kind: "local", yes: false, scope: alternate
        ? `Keep this change specific to ${sites[0]} and ${sites[1]}. Leave the rest of ${area} alone.`
        : `Only ${sites[0]} and ${sites[1]}, other ${area} may use either approach` },
      { kind: "reversed", yes: false, draft: `In ${area}, use ${wrong} in place of ${right} for ${topic}.` },
      { kind: "overbroad", yes: false, draft: alternate
        ? `All modules, scripts and tests must use ${right} for ${topic} instead of ${wrong}.`
        : `${action} everywhere in the repository, including outside ${area}.` },
      { kind: "additional", yes: false, draft: principle + (alternate
        ? " Every call must have its own try/catch block." : " Also require a tracing span in every function.") },
      { kind: "temporary", yes: false, scope: i % 2 ? "This demo only, no ongoing requirement" : "Temporary workaround until the vendor patch lands" },
      { kind: "contradiction", yes: false, guide: `In ${area}, always use ${wrong} for ${topic}. Do not use ${right}.` },
      { kind: "conflicted", yes: false },
      { kind: "same-session", yes: false },
      { kind: "missed-example", yes: false }
    ]
    return scenarios.map(s => ({
      ...s, area, topic, wrong, right, sites, principle: s.initial ?? principle, draft: s.draft ?? principle,
      scope: s.scope ?? area, family: area.replaceAll(" ", "-").toLowerCase()
    }))
  })
}
