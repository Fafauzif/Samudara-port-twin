import { simulate, normalizeScenario } from './model'
import type { Scenario } from './model'
self.onmessage = (event: MessageEvent<{id:number;scenario:Scenario}>) => {
 const {id,scenario}=event.data
 try {
   const start=performance.now()
   const run=simulate(normalizeScenario(scenario))
   self.postMessage({id,run,elapsed:Math.round(performance.now()-start)})
 } catch(error) {
   self.postMessage({id,error:error instanceof Error?error.message:String(error)})
 }
}
