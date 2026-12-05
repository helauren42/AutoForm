const inputElems = document.getElementsByTagName("input");

function getType(elem: HTMLInputElement) {
  if (elem.type)
    return elem.type;
}

for (const elem of inputElems) {
  elem.type;
  elem.innerText

}
