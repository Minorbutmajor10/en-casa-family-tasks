export default {
  people: ["Alicia", "Nora", "Teo"],
  tasks: [
    [
      "Regar las plantas",
      "Comprueba si la tierra está seca.",
      Array.from({ length: 7 }, (_, i) => [i + 1, "Alicia", ""]),
    ],
    [
      "Separar reciclaje",
      "Lleva papel y cartón al contenedor.",
      [
        [2, "Nora", ""],
        [5, "Teo", ""],
      ],
    ],
    [
      "Ordenar la despensa",
      "Deja los productos próximos a vencer al frente.",
      [
        [3, "Teo", ""],
        [6, "Nora", ""],
      ],
    ],
    [
      "Preparar la lista de compras",
      "Anota lo que falta para la semana.",
      [[7, null, ""]],
    ],
  ],
};
