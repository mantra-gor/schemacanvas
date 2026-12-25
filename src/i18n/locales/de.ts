import type { LanguageMetadata, LanguageTranslation } from '../types';

export const de: LanguageTranslation = {
    translation: {
        top_bar: {
            new_diagram: 'Neu',
            browse: 'Öffnen',
        },
        menu: {
            actions: {
                new: 'Neu...',
                browse: 'Alle Datenbanken...',
                save: 'Speichern',
                import: 'Datenbank importieren',
                export_sql: 'SQL exportieren',
                delete_diagram: 'Löschen',
            },
            edit: {
                edit: 'Bearbeiten',
                undo: 'Rückgängig',
                redo: 'Wiederholen',
                clear: 'Leeren',
            },
            view: {
                view: 'Ansicht',
                show_cardinality: 'Kardinalität anzeigen',
                show_field_attributes: 'Feldattribute anzeigen',
                zoom_on_scroll: 'Zoom beim Scrollen',
                show_views: 'Datenbankansichten',
                theme: 'Stil',
                // TODO: Translate
                show_minimap: 'Show Mini Map',
            },
            help: {
                help: 'Hilfe',
            },
        },

        delete_diagram_alert: {
            title: 'Diagramm löschen',
            description:
                'Diese Aktion kann nicht rückgängig gemacht werden. Das Diagramm wird dauerhaft gelöscht.',
            cancel: 'Abbrechen',
            delete: 'Löschen',
        },

        clear_diagram_alert: {
            title: 'Diagramm leeren',
            description:
                'Diese Aktion kann nicht rückgängig gemacht werden. Alle Daten im Diagramm werden dauerhaft gelöscht.',
            cancel: 'Abbrechen',
            clear: 'Leeren',
        },

        reorder_diagram_alert: {
            title: 'Diagramm automatisch anordnen',
            description:
                'Diese Aktion wird alle Tabellen im Diagramm neu anordnen. Möchten Sie fortfahren?',
            reorder: 'Automatisch anordnen',
            cancel: 'Abbrechen',
        },

        copy_to_clipboard_toast: {
            unsupported: {
                title: 'Kopieren fehlgeschlagen',
                description: 'Zwischenablage nicht unterstützt',
            },
            failed: {
                title: 'Kopieren fehlgeschlagen',
                description:
                    'Etwas ist schiefgelaufen. Bitte versuchen Sie es erneut.',
            },
        },

        theme: {
            system: 'System',
            light: 'Hell',
            dark: 'Dunkel',
        },

        last_saved: 'Zuletzt gespeichert',
        loading_diagram: 'Diagramm wird geladen...',
        select_all: 'Alles auswählen',
        clear: 'Leeren',
        show_more: 'Mehr anzeigen',
        show_less: 'Weniger anzeigen',
        copy_to_clipboard: 'In die Zwischenablage kopieren',
        copied: 'Kopiert!',

        side_panel: {
            tables_section: {
                tables: 'Tabellen',
                add_table: 'Tabelle hinzufügen',
                add_view: 'Ansicht hinzufügen',
                collapse: 'Alle einklappen',
                all_hidden: 'Alle Tabellen sind ausgeblendet',
                show_all: 'Alle anzeigen',

                table: {
                    fields: 'Felder',
                    nullable: 'Nullable?',
                    primary_key: 'Primärschlüssel',
                    indexes: 'Indizes',
                    check_constraints: 'Prüfbedingungen',
                    comments: 'Kommentare',
                    no_comments: 'Keine Kommentare',
                    add_field: 'Feld hinzufügen',
                    add_index: 'Index hinzufügen',
                    add_check: 'Prüfung hinzufügen',
                    index_select_fields: 'Felder auswählen',
                    no_types_found: 'Keine Datentypen gefunden',
                    field_name: 'Name',
                    field_type: 'Datentyp',
                    field_actions: {
                        title: 'Feldattribute',
                        unique: 'Eindeutig',
                        auto_increment: 'Automatisch hochzählen',
                        comments: 'Kommentare',
                        no_comments: 'Keine Kommentare',
                        delete_field: 'Feld löschen',
                        // TODO: Translate
                        default_value: 'Default Value',
                        no_default: 'No default',
                        // TODO: Translate
                        character_length: 'Max Length',
                        precision: 'Präzision',
                        scale: 'Skalierung',
                    },
                    index_actions: {
                        title: 'Indexattribute',
                        name: 'Name',
                        unique: 'Eindeutig',
                        index_type: 'Indextyp',
                        delete_index: 'Index löschen',
                    },
                    check_constraint_actions: {
                        expression: 'Ausdruck',
                        delete: 'Prüfbedingung löschen',
                    },
                    table_actions: {
                        change_schema: 'Schema ändern',
                        add_field: 'Feld hinzufügen',
                        add_index: 'Index hinzufügen',
                        duplicate_table: 'Duplicate Table', // TODO: Translate
                        delete_table: 'Tabelle löschen',
                    },
                },
                empty_state: {
                    title: 'Keine Tabellen',
                },
            },
            refs_section: {
                add_relationship: 'Beziehung hinzufügen',
                relationships: 'Beziehungen',
                dependencies: 'Abhängigkeiten',
                relationship: {
                    cardinality: 'Kardinalität',
                    delete_relationship: 'Löschen',
                    switch_tables: 'Tabellen tauschen',
                },
                dependency: {
                    delete_dependency: 'Löschen',
                },
                empty_state: {
                    title: 'Keine Beziehungen',
                },
            },

            areas_section: {
                add_area: 'Bereich hinzufügen',

                area: {
                    area_actions: {
                        delete_area: 'Bereich löschen',
                    },
                },
                empty_state: {
                    title: 'Keine Bereiche',
                },
            },

            visuals_section: {
                tabs: {
                    areas: 'Bereiche',
                    notes: 'Notizen',
                },
            },

            notes_section: {
                add_note: 'Notiz hinzufügen',
                empty_state: {
                    title: 'Keine Notizen',
                },
                note: {
                    empty_note: 'Leere Notiz',
                    note_actions: {
                        edit_content: 'Inhalt bearbeiten',
                        delete_note: 'Notiz löschen',
                    },
                },
            },

            custom_types_section: {
                custom_types: 'Benutzerdefinierte Typen',
                new_type: 'Neuer Typ',
                empty_state: {
                    title: 'Keine benutzerdefinierten Typen',
                },
                custom_type: {
                    kind: 'Art',
                    enum_values: 'Enum-Werte',
                    composite_fields: 'Felder',
                    no_fields: 'Keine Felder definiert',
                    no_values: 'Keine Enum-Werte definiert',
                    field_name_placeholder: 'Feldname',
                    field_type_placeholder: 'Typ auswählen',
                    add_field: 'Feld hinzufügen',
                    custom_type_actions: {
                        highlight_fields: 'Felder hervorheben',
                        clear_field_highlight: 'Hervorhebung entfernen',
                    },
                    delete_custom_type: 'Typ löschen',
                },
            },
        },

        toolbar: {
            zoom_in: 'Vergrößern',
            zoom_out: 'Verkleinern',
            show_all: 'Alle anzeigen',
            undo: 'Rückgängig',
            redo: 'Wiederholen',
            reorder_diagram: 'Diagramm automatisch anordnen',
            custom_type_highlight_tooltip:
                'Highlighting "{{typeName}}" - Click to clear',
            highlight_overlapping_tables: 'Überlappende Tabellen hervorheben',
        },

        new_diagram_dialog: {
            database_selection: {
                title: 'Welche Datenbank verwenden Sie?',
                description:
                    'Jede Datenbank hat ihre eigenen Funktionen und Möglichkeiten.',
            },

            import_database: {
                title: 'Datenbank importieren',
                database_edition: 'Datenbank Edition:',
                step_1: 'Führen Sie dieses Skript in Ihrer Datenbank aus:',
                step_2: 'Fügen Sie das Skriptergebnis hier ein →',
                ssms_instructions: {
                    button_text: 'SSMS Anweisungen',
                    title: 'Anweisungen',
                    step_1: 'Gehen Sie zu Tools > Optionen > Abfrageergebnisse > SQL Server.',
                    step_2: 'Wenn Sie "Ergebnisse in Raster" verwenden, ändern Sie die maximale Zeichenanzahl für Nicht-XML-Daten (auf 9999999 setzen).',
                },
                status: {
                    ready: 'Bereit zum Import',
                    tables: 'Tabellen: {{number}}',
                    columns: 'Spalten: {{number}}',
                    relationships: 'Beziehungen: {{number}}',
                    views: 'Ansichten: {{number}}',
                    warnings: 'Warnungen: {{number}}',
                },
                query_problem: {
                    cut_off:
                        'Das Ergebnis ist unvollständig: Es bricht mittendrin ab. Viele Datenbankprogramme kürzen lange Werte. Erhöhen Sie diese Grenze oder speichern Sie das Ergebnis in einer Datei und fügen Sie es dann ganz ein.',
                    no_tables:
                        'Das Ergebnis enthält keine Tabellen. Die Abfrage liest die Datenbank, mit der Sie verbunden sind: Wählen Sie die mit Ihren Tabellen und führen Sie sie erneut aus.',
                    is_query:
                        'Das ist die Abfrage, nicht ihr Ergebnis. Führen Sie sie in Ihrer Datenbank aus und fügen Sie dann ein, was sie zurückgibt.',
                    other_method:
                        'Das ist nicht das Ergebnis der Abfrage. Wählen Sie "{{method}}", um es zu importieren.',
                    other_database:
                        'Dieses Ergebnis stammt aus {{found}}, ausgewählt ist aber {{expected}}. Führen Sie die hier gezeigte Abfrage in {{expected}} aus oder erstellen Sie ein neues Diagramm für {{found}}.',
                    not_a_result:
                        'Das ist nicht das Ergebnis der Abfrage. Führen Sie die hier gezeigte Abfrage aus und fügen Sie alles ein, was sie zurückgibt.',
                },
                other_script:
                    'Das sieht nach einem Skript für {{found}} aus, ausgewählt ist aber {{expected}}. Teile davon können deshalb falsch gelesen werden. Erstellen Sie ein neues Diagramm für {{found}}, um es zu importieren.',
                open_file: 'Datei öffnen',
                file_too_large:
                    'Diese Datei ist größer als {{max}} MB. Exportieren Sie die Datenbank ohne ihre Daten und öffnen Sie diese Datei.',
                import_failed:
                    'Der Import ist fehlgeschlagen. Prüfen Sie das Skript und versuchen Sie es erneut.',
            },
            select_tables: {
                title: 'Tabellen für den Import auswählen',
                limit: 'Es können höchstens {{max}} auf einmal importiert werden.',
                search: 'Nach Namen suchen',
                all_tables: 'Alle Tabellen: {{number}}',
                all_views: 'Alle Ansichten: {{number}}',
                selected: 'Ausgewählt: {{number}}',
                no_results: 'Nichts passt zu "{{search}}".',
            },
            back: 'Zurück',
            // TODO: Translate
            import_from_file: 'Import from File',
            empty_diagram: 'Leere Datenbank',
            import: 'Importieren',
        },

        open_diagram_dialog: {
            title: 'Datenbank öffnen',
            description: 'Wählen Sie ein Diagramm aus der Liste unten aus.',
            table_columns: {
                name: 'Name',
                last_modified: 'Zuletzt geändert',
                tables_count: 'Tabellen',
            },
            cancel: 'Abbrechen',
            open: 'Öffnen',
            new_database: 'Neue Datenbank',

            diagram_actions: {
                open: 'Öffnen',
                duplicate: 'Duplizieren',
                delete: 'Löschen',
            },
        },

        create_relationship_dialog: {
            title: 'Beziehung erstellen',
            primary_table: 'Primäre Tabelle',
            primary_field: 'Primäres Feld',
            referenced_table: 'Referenzierte Tabelle',
            referenced_field: 'Referenziertes Feld',
            primary_table_placeholder: 'Tabelle auswählen',
            primary_field_placeholder: 'Feld auswählen',
            referenced_table_placeholder: 'Tabelle auswählen',
            referenced_field_placeholder: 'Feld auswählen',
            no_tables_found: 'Keine Tabellen gefunden',
            no_fields_found: 'Keine Felder gefunden',
            create: 'Erstellen',
            cancel: 'Abbrechen',
        },

        import_database_dialog: {
            title: 'In aktuelles Diagramm importieren',
        },

        export_image_dialog: {
            title: 'Bild exportieren',
            description: 'Wählen Sie den Skalierungsfaktor für den Export:',
            scale_1x: '1x (Niedrige Qualität)',
            scale_2x: '2x (Normale Qualität)',
            scale_4x: '4x (Beste Qualität)',
            cancel: 'Abbrechen',
            export: 'Exportieren',
            // TODO: Translate
            advanced_options: 'Advanced Options',
            pattern: 'Include background pattern',
            pattern_description: 'Add subtle grid pattern to background.',
            transparent: 'Transparent background',
            transparent_description: 'Remove background color from image.',
            large_svg_warning: 'Large diagram: SVG export may take a while.',
        },

        new_table_schema_dialog: {
            title: 'Schema auswählen',
            description:
                'Mehrere Schemas sind derzeit angezeigt. Wählen Sie eines für die neue Tabelle aus.',
            cancel: 'Abbrechen',
            confirm: 'Bestätigen',
        },

        update_table_schema_dialog: {
            title: 'Schema ändern',
            description: 'Schema der Tabelle "{{tableName}}" ändern',
            cancel: 'Abbrechen',
            confirm: 'Ändern',
        },
        create_table_schema_dialog: {
            title: 'Neues Schema erstellen',
            description:
                'Es existieren noch keine Schemas. Erstellen Sie Ihr erstes Schema, um Ihre Tabellen zu organisieren.',
            create: 'Erstellen',
            cancel: 'Abbrechen',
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
            one_to_one: 'Ein zu Eins (1:1)',
            one_to_many: 'Ein zu Viele (1:n)',
            many_to_one: 'Viele zu Eins (n:1)',
            many_to_many: 'Viele zu Viele (n:m)',
        },

        canvas_context_menu: {
            new_table: 'Neue Tabelle',
            new_view: 'Neue Ansicht',
            new_relationship: 'Neue Beziehung',
            new_area: 'Neuer Bereich',
            new_note: 'Neue Notiz',
        },

        table_node_context_menu: {
            edit_table: 'Tabelle bearbeiten',
            add_relationship: 'Add Relationship', // TODO: Translate
            move_to_area: 'In Bereich verschieben',
            no_area: 'Kein Bereich',
        },

        canvas: {
            all_tables_hidden: 'Alle Tabellen sind ausgeblendet',
            show_all_tables: 'Alle anzeigen',
        },

        // TODO: Add translations
        snap_to_grid_tooltip: 'Snap to Grid (Hold {{key}})',

        tool_tips: {
            double_click_to_edit: 'Doppelklicken zum Bearbeiten',
        },

        language_select: {
            change_language: 'Sprache',
        },

        on: 'Ein',
        off: 'Aus',
    },
};

export const deMetadata: LanguageMetadata = {
    name: 'German',
    nativeName: 'Deutsch',
    code: 'de',
};
