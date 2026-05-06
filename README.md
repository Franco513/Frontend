# 🏥 Gestión Quirúrgica — Interfaz Web

Interfaz gráfica profesional para el sistema de Gestión Quirúrgica (UPDS).
Construida con **HTML5 + CSS3 + JavaScript Vanilla**. No requiere frameworks ni instalación de dependencias.

---

## 📁 Estructura del Proyecto

```
gestion_quirurgica_ui/
│
├── index.html          ← Archivo principal (abrir este)
├── README.md
│
├── css/
│   └── styles.css      ← Estilos completos (tema oscuro médico)
│
└── js/
    ├── api.js          ← Servicio de conexión a la API + utilidades
    └── pages.js        ← Lógica de cada módulo/página
```

---

## 🚀 Cómo usar

### 1. Levantar la API (.NET 8)

```bash
cd "Gestion Quirurgica"
dotnet run
```

La API quedará disponible en: `http://localhost:5108`

> Si tu API corre en otro puerto, editar `js/api.js` línea 3:
> ```js
> baseURL: 'http://localhost:TU_PUERTO/api',
> ```

### 2. Abrir la interfaz

Simplemente **abrir `index.html` en el navegador**.

> ⚠️ **Nota CORS**: Si el navegador bloquea las peticiones, levanta la interfaz con un servidor local:
>
> ```bash
> # Con Python
> python -m http.server 3000
>
> # Con Node.js (npx)
> npx serve .
>
> # Con VS Code: instala la extensión "Live Server" y click derecho → "Open with Live Server"
> ```

---

## ✅ Funcionalidades

| Módulo | Ver | Crear | Editar | Eliminar |
|--------|-----|-------|--------|---------|
| Dashboard | ✅ | — | — | — |
| Pacientes | ✅ | ✅ | ✅ | ✅ |
| Cirujanos | ✅ | ✅ | ✅ | ✅ |
| Salas Quirúrgicas | ✅ | ✅ | ✅ | ✅ |
| Equipos Médicos | ✅ | ✅ | ✅ | ✅ |
| Procedimientos | ✅ | ✅ | ✅ | ✅ |
| Programación Cirugías | ✅ | ✅ | Aprobar/Rechazar | ✅ |
| Inventario Insumos | ✅ | ✅ | Consumo | ✅ |
| Roles Quirúrgicos | ✅ | ✅ | — | ✅ |
| Timeline Incidencias | ✅ | ✅ | — | ✅ |
| Fallecimientos | ✅ | ✅ | Legalizar | — |
| MIS (UC01–UC10) | ✅ | — | — | — |
| Consultas Genéricas (CG01–CG08) | ✅ | — | — | — |

---

## 🎨 Diseño

- **Tema**: Oscuro médico (dark mode)
- **Colores**: Azul cian (#00C8FF) + verde menta (#00E5A0) sobre fondos oscuros
- **Fuentes**: Space Grotesk (títulos) + DM Sans (texto) + JetBrains Mono (códigos)
- **Responsive**: Sidebar colapsable en pantallas pequeñas

---

## ⚙️ Configuración de CORS en la API

Si ves errores de CORS en la consola del navegador, agrega esto en `Program.cs` antes de `app.Build()`:

```csharp
builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
        policy.AllowAnyOrigin().AllowAnyMethod().AllowAnyHeader());
});
```

Y después de `app.Build()`:

```csharp
app.UseCors();
```

---

## 🏫 UPDS · Sistema de Gestión Quirúrgica · .NET 8 + PostgreSQL
