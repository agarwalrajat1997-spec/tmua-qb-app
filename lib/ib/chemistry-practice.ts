import type { IbQuestion } from "./question";
type Chem = Extract<IbQuestion,{subject:"chemistry"}>;
export const gradeSeven = (q: Chem) => q.number>=551 && q.number<=560 ||
  (q.number>=501 && q.number<=520 && ![
    [501,503,507,513,516],[503,506,512,516,518],[502,507,512,513,519],
    [504,505,507,512,513],[503,507,509,513,515],[501,502,505,514,516]
  ][["structure-1","structure-2","structure-3","reactivity-1","reactivity-2","reactivity-3"].indexOf(q.topicId)]?.includes(q.number));
export function paperFor(q:Chem){
  return q.questionType==="multiple-choice"?"1A":q.questionType==="data-based"?"1B":"2";
}
export const paperName=(q:Chem)=>"Paper "+paperFor(q)+" style";
const guidance:Record<string,[string,string]>={
"S1.1":["Track each component through the physical change. Decide which properties are conserved.","Separate changes in particle motion from changes in particle arrangement or attraction."],
"S1.2":["List proton, neutron and electron counts separately. Identify what the measurement counts.","Weight isotope masses by atom fractions. For ion peaks check the charge before assigning a mass."],
"S1.3":["Count the electrons or identify the two energy levels involved before interpreting the data.","Check orbital occupancy and energy order. For photons, a larger gap means higher frequency and shorter wavelength."],
"S1.4":["Choose a common basis such as one litre, 100 g or a single mole of formula units.","Convert the measured quantity to moles before applying any particle ratios. Keep unrounded intermediate values."],
"S1.5":["List the quantities that stay fixed. Check temperature and pressure units against R.","Write pV/T for each state. Decide whether the amount of gas or its composition changes."],
"S2.1":["List the charges and relative sizes of the ions involved.","Check neutrality for formulas. For a property, explain how electrostatic attraction or ion mobility changes."],
"S2.2":["Start with valence electrons and connectivity. Mark lone pairs separately.","Separate the geometry of electron domains from molecular shape. Distinguish covalent bonds from attractions between molecules."],
"S2.3":["Identify the particles that can move and those that occupy lattice sites.","Link charge transport to mobile electrons and mechanical properties to ion arrangement and attraction."],
"S2.4":["Locate the backbone and the groups attached to it. For a lattice, look for displaced or extra atoms.","Track what changes on joining units. For an open chain of n monomers there are n − 1 joins."],
"S3.1":["Locate the elements by period and group. Write out the relevant valence electrons.","Compare nuclear charge, shielding and occupied shells separately. For ions, check the electron count again."],
"S3.2":["Mark the functional groups, the carbon skeleton and equivalent positions.","Check that one structure accounts for every observation. A single matching feature rarely proves identity."],
"R1.1":["Define the system and list everything that gains or loses heat.","Calculate heat for each component, reverse the sign for the reacting system and use the amount that actually reacted."],
"R1.2":["Write the target equation and align the states and coefficients of the supplied steps.","Reversing a step reverses its sign. Check that all intermediates cancel and count each broken bond once."],
"R1.3":["Compare on a common basis such as energy delivered, fuel mass or moles of carbon.","Balance combustion before comparing emissions. Distinguish released energy from useful energy."],
"R1.4":["Put enthalpy and entropy on the same energy scale and use kelvin.","Check the sign of each term in ΔG = ΔH − TΔS. Separate standard conditions, equilibrium and rate."],
"R2.1":["Write a balanced equation. Convert all starting quantities into amounts.","Compare moles divided by coefficients. Apply the percentage yield only after finding the theoretical maximum."],
"R2.2":["Distinguish the change per unit time from the total change. Identify controlled variables.","For graphs, compare gradients at equivalent points. For paired runs, isolate one concentration at a time."],
"R2.3":["Separate the instant of the disturbance from the subsequent return to equilibrium.","At fixed temperature K stays constant. Compare how each concentration changes before predicting the net direction."],
"R3.1":["Write the proton transfer and compare amounts before calculating concentrations.","After any neutralization, list the species left and decide whether excess strong reagent or a weak equilibrium controls pH."],
"R3.2":["Identify which species loses electrons and which gains them. Label the electrode if relevant.","Balance atoms and charge separately, then cancel equal numbers of electrons. Check the current direction against the reaction."],
"R3.3":["Track each unpaired electron through the reaction.","Count radicals before and after each step and distinguish starting a chain from continuing it."],
"R3.4":["Mark electron-rich and electron-poor sites. Identify the bond that changes.","Follow the electron pair from its source to its destination, then check formal charges and the number of bonds."]
};
export function hintsFor(q:Chem){return guidance[q.syllabusCode]??["Identify the process and the available data.","Check conservation of atoms and charge."];}
export function examiner(q:Chem){
  const notes:string[]=[];
  if(q.number>=501 && q.number<=520)notes.push("Compare your method with the reasoning below before retrying. A correct option earns the single mark.");
  if(q.parts.some(p=>/calculate|determine|estimate|find|derive/i.test(p.prompt)) && q.marks>=3) notes.push("Award later method marks for a consistent, chemically possible use of an earlier result. Keep the original accuracy deduction. A second independent error is assessed separately.");
  if(q.parts.some(p=>/uncertaint|plot|gradient|extrapolat/i.test(p.prompt)))notes.push("Allow a defensible reading within half a small division where no range is specified. For a gradient, accept two well-separated points on the fitted line. Use the stated uncertainty convention.");
  if(q.parts.some(p=>/equation|structure|formula|isomer/i.test(p.prompt)))notes.push("Accept equivalent structures and proportionally balanced equations unless the prompt fixes the representation or coefficients. Preserve atom counts, charge and any requested states.");
  if(q.parts.some(p=>/evaluate|suggest|assess|limitation|improve/i.test(p.prompt)))notes.push("Accept a different scientifically sound evaluation supported by the evidence. An improvement should address the stated limitation.");
  return notes;
}

export function timedSelection(list:IbQuestion[],seed:string){
 const minutes=Number(seed.split("-")[1]);
 let state=Number(seed.split("-")[0])>>>0;
 const next=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296};
 const pool=list.map(q=>({q,n:next()})).sort((a,b)=>a.n-b.n).map(x=>x.q);
 const chosen:IbQuestion[]=[];
 let left=Math.round(minutes*0.65);
 for(let turn=0;turn<8 && left>0;turn++){
   const type=["multiple-choice","structured","data-based"][turn%3];
   const candidates=pool.filter(q=>q.marks<=left && !chosen.includes(q));
   const pick=candidates.find(q=>q.subject==="chemistry"&&q.questionType===type&&!chosen.some(p=>p.syllabusCode===q.syllabusCode))||
     candidates.find(q=>q.subject==="chemistry"&&q.questionType===type)||candidates[0];
   if(!pick)break;
   chosen.push(pick);left-=pick.marks;
 }
 return chosen.length?chosen:pool.slice(0,1);
}
