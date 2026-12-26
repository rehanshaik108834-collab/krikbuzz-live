const roles = ['Keeper','Opener','Batter','Batter','Finisher','All-rounder','All-rounder','Spinner','Pace','Spinner','Pace']
function team(name:string, names:string[]){
  return {name, players:names.map((name,id)=>({id,name,role:roles[id]}))}
}
export const teams = [
  team('Mumbai Waves', ['Asha Rao','Tara Shah','Neha Roy','Ira Patel','Diya Sen','Rhea Das','Mira Pai','Sara Joshi','Nia Jain','Simran Gill','Zoya Mir']),
  team('Delhi Kings', ['Kavya Singh','Noor Ali','Meera Raj','Anya Kapoor','Riya Dev','Sana Bose','Jia Khanna','Rashi Iyer','Anika Paul','Pari Sethi','Leela Khan'])
]
// Five bowling options, two non-consecutive overs each.
export const rotation = [10,8,7,9,5,7,9,5,8,10]
export function player(innings:number,index:number){
  return teams[innings-1].players[index]
}
