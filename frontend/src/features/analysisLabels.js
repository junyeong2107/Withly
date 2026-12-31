import {titleOf,human,dateLabel} from '../shared/ui'

// The v1 wire format combines a name and an ID. Match the original base
// snapshot, including the entire name, before formatting any labels.
export function analysisLabels(references){
  const assets=references.map(r=>r.asset)
  const costs=new Map()
  const tools=new Map()
  for(const {asset,role} of references){
    const title=titleOf(asset,assets)
    costs.set(asset.name+' · '+asset.id,title)
    const label=asset.name+' · '+role+' ['+asset.id.slice(0,6)+']'
    tools.set(label,title+' · '+human(role))
  }
  const longestFirst=entries=>[...entries].sort(([a],[b])=>b.length-a.length)
  const ordered=longestFirst(costs)
  function explanation(text){
    for(const [raw,label] of ordered){
      if(text.startsWith(raw+' · ')){
        const reason=text.slice(raw.length+3)
        return label+' · '+human(reason)
      }
    }
    return human(text).replace(/ · (\d{4}-\d{2}-\d{2}) · /,(_,date)=>' · '+dateLabel(date)+' · ')
  }
  const known=longestFirst(tools)
  function finding(text){
    if(!text) return text
    for(const [raw,label] of known) text=text.replaceAll(raw,()=>label)
    return human(text)
  }
  return {explanation,finding,asset:raw=>costs.get(raw) || '자산 연결 확인 필요'}
}
