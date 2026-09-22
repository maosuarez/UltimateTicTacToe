## Why

Para fomentar la educación tecnológica en jóvenes de 10 a 17 años, necesitamos una manera amigable de que puedan crear sus propios bots para el juego. El motor de IA actual (Rust y Python Sandbox) es muy potente pero inaccesible para principiantes sin conocimientos de programación. Introducir un constructor visual basado en bloques permitirá reducir la barrera de entrada y crear una curva de aprendizaje progresiva.

## What Changes

- Implementación de un nuevo constructor de IA basado en bloques visuales (estilo Blockly o React Flow).
- Traducción (AST) de la lógica de los bloques a instrucciones JSON.
- Ejecución de este AST mediante un intérprete veloz en Rust o enviándolo al sandbox de Python para escenarios avanzados.
- Creación de un "Laboratorio" con mini-tutoriales gamificados (del nivel básico "aleatorio" hasta "heurística avanzada").
- Integración en la nube para guardar y competir asíncronamente con los "cerebros" creados.

## Capabilities

### New Capabilities

- `ai-engine/visual-builder`: Define el esquema AST, los componentes de UI del constructor visual de bloques, y las fases de interpretación (Rust/Python) para evaluar las reglas definidas por el jugador y conectarlas al juego.

### Modified Capabilities

- `ui-design-system`: Modificaciones menores para incluir los nuevos componentes de laboratorio y lienzo de bloques.
- `ai-engine`: Extensión del motor existente para soportar la ejecución del AST proveniente del frontend visual.

## Impact

- **UI/Frontend:** Nuevo módulo visual en React, integración de librerías de diagramas de bloques (Blockly/React Flow), nuevas pantallas de "Laboratorio".
- **Estado (Zustand):** Nuevo store para gestionar el estado del lienzo, bloques y AST.
- **Backend Rust:** Nuevo módulo parseador e intérprete del JSON AST.
- **Supabase:** Nuevas tablas o columnas para persistir los "cerebros" JSON de cada usuario y habilitar las batallas asíncronas.
