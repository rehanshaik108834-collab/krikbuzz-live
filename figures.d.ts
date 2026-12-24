export type Shape='balls'|'wicket'|'scorebook'
export function mount(shape:Shape,stage:HTMLElement,svg:SVGSVGElement,pick:(index:number)=>void):
  {destroy:()=>void,focus:(index:number)=>void}
