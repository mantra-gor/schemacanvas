import type { LanguageMetadata, LanguageTranslation } from '../types';

export const es: LanguageTranslation = {
    translation: {
        top_bar: {
            new_diagram: 'Nuevo',
            browse: 'Abrir',
        },
        menu: {
            actions: {
                new: 'Nuevo...',
                browse: 'Todas las bases de datos...',
                save: 'Guardar',
                import: 'Importar Base de Datos',
                export_sql: 'Exportar SQL',
                delete_diagram: 'Eliminar',
            },
            edit: {
                edit: 'Editar',
                undo: 'Deshacer',
                redo: 'Rehacer',
                clear: 'Limpiar',
            },
            view: {
                view: 'Ver',
                show_cardinality: 'Mostrar Cardinalidad',
                show_field_attributes: 'Mostrar Atributos de Campo',
                zoom_on_scroll: 'Zoom al Desplazarse',
                show_views: 'Vistas de Base de Datos',
                theme: 'Tema',
                // TODO: Translate
                show_minimap: 'Show Mini Map',
            },
            help: {
                help: 'Ayuda',
            },
        },

        delete_diagram_alert: {
            title: 'Eliminar Diagrama',
            description:
                'Esta acción no se puede deshacer. Esto eliminará permanentemente el diagrama.',
            cancel: 'Cancelar',
            delete: 'Eliminar',
        },

        clear_diagram_alert: {
            title: 'Limpiar Diagrama',
            description:
                'Esta acción no se puede deshacer. Esto eliminará permanentemente todos los datos en el diagrama.',
            cancel: 'Cancelar',
            clear: 'Limpiar',
        },

        reorder_diagram_alert: {
            title: 'Organizar Diagrama Automáticamente',
            description:
                'Esta acción reorganizará todas las tablas en el diagrama. ¿Deseas continuar?',
            reorder: 'Organizar Automáticamente',
            cancel: 'Cancelar',
        },

        copy_to_clipboard_toast: {
            unsupported: {
                title: 'Copia fallida',
                description: 'Portapapeles no soportado',
            },
            failed: {
                title: 'Copia fallida',
                description: 'Algo salió mal. Por favor, inténtelo de nuevo.',
            },
        },

        theme: {
            system: 'Sistema',
            light: 'Claro',
            dark: 'Oscuro',
        },

        last_saved: 'Último guardado',
        loading_diagram: 'Cargando diagrama...',
        select_all: 'Seleccionar todo',
        clear: 'Limpiar',
        show_more: 'Mostrar más',
        show_less: 'Mostrar menos',
        copy_to_clipboard: 'Copy to Clipboard',
        copied: 'Copied!',

        side_panel: {
            tables_section: {
                tables: 'Tablas',
                add_table: 'Agregar Tabla',
                add_view: 'Agregar Vista',
                collapse: 'Colapsar Todo',
                all_hidden: 'Todas las tablas están ocultas',
                show_all: 'Mostrar todo',

                table: {
                    fields: 'Campos',
                    nullable: '¿Opcional?',
                    primary_key: 'Clave Primaria',
                    indexes: 'Índices',
                    check_constraints: 'Restricciones de verificación',
                    comments: 'Comentarios',
                    no_comments: 'Sin comentarios',
                    add_field: 'Agregar Campo',
                    add_index: 'Agregar Índice',
                    add_check: 'Agregar verificación',
                    index_select_fields: 'Seleccionar campos',
                    field_name: 'Nombre',
                    field_type: 'Tipo',
                    no_types_found: 'No se encontraron tipos',
                    field_actions: {
                        title: 'Atributos del Campo',
                        unique: 'Único',
                        auto_increment: 'Autoincremento',
                        comments: 'Comentarios',
                        no_comments: 'Sin comentarios',
                        delete_field: 'Eliminar Campo',
                        // TODO: Translate
                        default_value: 'Default Value',
                        no_default: 'No default',
                        // TODO: Translate
                        character_length: 'Max Length',
                        precision: 'Precisión',
                        scale: 'Escala',
                    },
                    index_actions: {
                        title: 'Atributos del Índice',
                        name: 'Nombre',
                        unique: 'Único',
                        index_type: 'Tipo de Índice',
                        delete_index: 'Eliminar Índice',
                    },
                    check_constraint_actions: {
                        expression: 'Expresión',
                        delete: 'Eliminar restricción',
                    },
                    table_actions: {
                        change_schema: 'Cambiar Esquema',
                        add_field: 'Agregar Campo',
                        add_index: 'Agregar Índice',
                        duplicate_table: 'Duplicate Table', // TODO: Translate
                        delete_table: 'Eliminar Tabla',
                    },
                },
                empty_state: {
                    title: 'No hay tablas',
                },
            },
            refs_section: {
                add_relationship: 'Agregar Relación',
                relationships: 'Relaciones',
                dependencies: 'Dependencias',
                relationship: {
                    cardinality: 'Cardinalidad',
                    delete_relationship: 'Eliminar',
                    switch_tables: 'Intercambiar tablas',
                },
                dependency: {
                    delete_dependency: 'Eliminar',
                },
                empty_state: {
                    title: 'Sin relaciones',
                },
            },

            areas_section: {
                add_area: 'Agregar Área',

                area: {
                    area_actions: {
                        delete_area: 'Eliminar Área',
                    },
                },
                empty_state: {
                    title: 'Sin áreas',
                },
            },

            visuals_section: {
                tabs: {
                    areas: 'Áreas',
                    notes: 'Notas',
                },
            },

            notes_section: {
                add_note: 'Agregar Nota',
                empty_state: {
                    title: 'Sin Notas',
                },
                note: {
                    empty_note: 'Nota vacía',
                    note_actions: {
                        edit_content: 'Editar Contenido',
                        delete_note: 'Eliminar Nota',
                    },
                },
            },

            custom_types_section: {
                custom_types: 'Tipos Personalizados',
                new_type: 'Nuevo Tipo',
                empty_state: {
                    title: 'Sin tipos personalizados',
                },
                custom_type: {
                    kind: 'Tipo',
                    enum_values: 'Valores Enum',
                    composite_fields: 'Campos',
                    no_fields: 'Sin campos definidos',
                    no_values: 'No hay valores de enum definidos',
                    field_name_placeholder: 'Nombre del campo',
                    field_type_placeholder: 'Seleccionar tipo',
                    add_field: 'Agregar Campo',
                    custom_type_actions: {
                        highlight_fields: 'Resaltar Campos',
                        clear_field_highlight: 'Quitar Resaltado',
                    },
                    delete_custom_type: 'Eliminar Tipo',
                },
            },
        },

        toolbar: {
            zoom_in: 'Acercar',
            zoom_out: 'Alejar',
            show_all: 'Mostrar Todo',
            undo: 'Deshacer',
            redo: 'Rehacer',
            reorder_diagram: 'Organizar Diagrama Automáticamente',
            custom_type_highlight_tooltip:
                'Highlighting "{{typeName}}" - Click to clear',
            highlight_overlapping_tables: 'Resaltar tablas superpuestas',
        },

        new_diagram_dialog: {
            database_selection: {
                title: '¿Cuál es tu Base de Datos?',
                description:
                    'Cada base de datos tiene sus propias características y capacidades únicas.',
            },

            import_database: {
                title: 'Importa tu Base de Datos',
                database_edition: 'Edición de Base de Datos:',
                step_1: 'Ejecuta este script en tu base de datos:',
                step_2: 'Pega el resultado del script aquí →',
                ssms_instructions: {
                    button_text: 'Instrucciones SSMS',
                    title: 'Instrucciones',
                    step_1: 'Ve a Herramientas > Opciones > Resultados de Consulta > SQL Server.',
                    step_2: 'Si estás usando "Resultados en Cuadrícula", cambia el Máximo de Caracteres Recuperados para Datos No XML (configúralo en 9999999).',
                },
                status: {
                    ready: 'Listo para importar',
                    tables: 'Tablas: {{number}}',
                    columns: 'Columnas: {{number}}',
                    relationships: 'Relaciones: {{number}}',
                    views: 'Vistas: {{number}}',
                    warnings: 'Advertencias: {{number}}',
                },
                query_problem: {
                    cut_off:
                        'El resultado no está completo: se corta a la mitad. Muchas herramientas de bases de datos acortan los valores largos. Aumenta ese límite o guarda el resultado en un archivo y luego pégalo entero.',
                    no_tables:
                        'El resultado no contiene tablas. La consulta lee la base de datos a la que estás conectado: selecciona la que tiene tus tablas y ejecútala de nuevo.',
                    is_query:
                        'Esta es la consulta, no su resultado. Ejecútala en tu base de datos y luego pega lo que devuelve.',
                    other_method:
                        'Este no es el resultado de la consulta. Elige "{{method}}" para importarlo.',
                    other_database:
                        'Este resultado es de {{found}}, pero está seleccionado {{expected}}. Ejecuta en {{expected}} la consulta que se muestra aquí o crea un diagrama nuevo para {{found}}.',
                    not_a_result:
                        'Este no es el resultado de la consulta. Ejecuta la consulta que se muestra aquí y pega todo lo que devuelve.',
                },
                other_script:
                    'Esto parece un script para {{found}}, pero está seleccionado {{expected}}, así que algunas partes pueden leerse mal. Crea un diagrama nuevo para {{found}} para importarlo.',
                open_file: 'Abrir archivo',
                file_too_large:
                    'Este archivo supera los {{max}} MB. Exporta la base de datos sin sus datos y abre ese archivo.',
                import_failed:
                    'La importación ha fallado. Revisa el script e inténtalo de nuevo.',
            },
            select_tables: {
                title: 'Selecciona las tablas que quieres importar',
                limit: 'Se pueden importar como máximo {{max}} a la vez.',
                search: 'Buscar por nombre',
                all_tables: 'Todas las tablas: {{number}}',
                all_views: 'Todas las vistas: {{number}}',
                selected: 'Seleccionado: {{number}}',
                no_results: 'Nada coincide con "{{search}}".',
            },
            back: 'Atrás',
            // TODO: Translate
            import_from_file: 'Import from File',
            empty_diagram: 'Base de datos vacía',
            import: 'Importar',
        },

        open_diagram_dialog: {
            title: 'Abrir Base de Datos',
            description:
                'Selecciona un diagrama para abrir de la lista a continuación.',
            table_columns: {
                name: 'Nombre',
                last_modified: 'Última modificación',
                tables_count: 'Tablas',
            },
            cancel: 'Cancelar',
            open: 'Abrir',
            new_database: 'Nueva Base de Datos',

            diagram_actions: {
                open: 'Abrir',
                duplicate: 'Duplicar',
                delete: 'Eliminar',
            },
        },

        create_relationship_dialog: {
            cancel: 'Cancelar',
            create: 'Crear',
            no_fields_found: 'No se encontraron campos',
            no_tables_found: 'No se encontraron tablas',
            primary_field: 'Campo Primario',
            primary_table: 'Tabla Primaria',
            primary_table_placeholder: 'Seleccionar tabla',
            primary_field_placeholder: 'Seleccionar campo',
            referenced_field: 'Campo Referenciado',
            referenced_field_placeholder: 'Seleccionar campo',
            referenced_table: 'Tabla Referenciada',
            referenced_table_placeholder: 'Seleccionar tabla',
            title: 'Crear Relación',
        },

        import_database_dialog: {
            title: 'Importar a Diagrama Actual',
        },

        export_image_dialog: {
            title: 'Exportar imagen',
            description: 'Escoge el factor de escalamiento para exportar:',
            scale_1x: '1x (Baja calidad)',
            scale_2x: '2x (Calidad normal)',
            scale_4x: '4x (Mejor calidad)',
            cancel: 'Cancelar',
            export: 'Exportar',
            // TODO: Translate
            advanced_options: 'Advanced Options',
            pattern: 'Include background pattern',
            pattern_description: 'Add subtle grid pattern to background.',
            transparent: 'Transparent background',
            transparent_description: 'Remove background color from image.',
            large_svg_warning: 'Large diagram: SVG export may take a while.',
        },

        new_table_schema_dialog: {
            title: 'Seleccionar Esquema',
            description:
                'Actualmente se muestran múltiples esquemas. Selecciona uno para la nueva tabla.',
            cancel: 'Cancelar',
            confirm: 'Confirmar',
        },

        update_table_schema_dialog: {
            title: 'Cambiar Esquema',
            description: 'Actualizar esquema de la tabla "{{tableName}}"',
            cancel: 'Cancelar',
            confirm: 'Cambiar',
        },
        create_table_schema_dialog: {
            title: 'Crear Nuevo Esquema',
            description:
                'Aún no existen esquemas. Crea tu primer esquema para organizar tus tablas.',
            create: 'Crear',
            cancel: 'Cancelar',
        },

        // TODO: Translate
        // TODO: Translate
        import_diagram_dialog: {
            title: 'Import Diagram',
            description: 'Paste the diagram JSON below:',
            cancel: 'Cancel',
            import: 'Import',
            error: {
                title: 'Error importing diagram',
                description:
                    'The diagram JSON is invalid. Please check the JSON and try again.',
            },
        },
        // TODO: Translate
        import_dbml_dialog: {
            error: {
                description: 'Failed to parse DBML. Please check the syntax.',
            },
        },
        relationship_type: {
            one_to_one: 'Uno a Uno',
            one_to_many: 'Uno a Muchos',
            many_to_one: 'Muchos a Uno',
            many_to_many: 'Muchos a Muchos',
        },

        canvas_context_menu: {
            new_table: 'Nueva Tabla',
            new_view: 'Nueva Vista',
            new_relationship: 'Nueva Relación',
            new_area: 'Nueva Área',
            new_note: 'Nueva Nota',
        },

        table_node_context_menu: {
            edit_table: 'Editar Tabla',
            add_relationship: 'Add Relationship', // TODO: Translate
            move_to_area: 'Mover a Área',
            no_area: 'Sin Área',
        },

        canvas: {
            all_tables_hidden: 'Todas las tablas están ocultas',
            show_all_tables: 'Mostrar todo',
        },

        // TODO: Add translations
        snap_to_grid_tooltip: 'Snap to Grid (Hold {{key}})',

        tool_tips: {
            double_click_to_edit: 'Doble clic para editar',
        },

        language_select: {
            change_language: 'Idioma',
        },

        on: 'Encendido',
        off: 'Apagado',
    },
};

export const esMetadata: LanguageMetadata = {
    name: 'Spanish',
    nativeName: 'Español',
    code: 'es',
};
