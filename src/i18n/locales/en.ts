import type { LanguageMetadata } from '../types';

export const en = {
    translation: {
        top_bar: {
            new_diagram: 'New',
            browse: 'Open',
            main_menu: 'Main menu',
            export: 'Export',
            image: 'Image',
            diagram_file: 'Diagram file',
            other_databases: 'Other databases',
            show_explorer: 'Show explorer',
            hide_explorer: 'Hide explorer',
            show_inspector: 'Show properties',
            hide_inspector: 'Hide properties',
        },
        explorer: {
            title: 'Explorer',
            objects: 'Objects',
            code: 'Code',
            resize: 'Resize the explorer',
            search: 'Search objects',
            clear_search: 'Clear search',
            nothing_found: 'Nothing has a name like "{{search}}".',
            view_options: 'List options',
            sort_by: 'Sort by',
            group_tables_by: 'Group tables by',
            group: {
                none: 'Nothing',
                schema: 'Schema',
                area: 'Area',
            },
            no_schema: 'No schema',
            no_area: 'No area',
            expand_all: 'Expand all',
            show_everything: 'Show everything',
            hidden_one: '{{count}} hidden',
            hidden_other: '{{count}} hidden',
            show: 'Show',
            hide: 'Hide',
            show_object: 'Show {{name}}',
            hide_object: 'Hide {{name}}',
            hidden_object: '{{name}}, hidden',
            views: 'Views',
            no_views: 'No views',
            unnamed: 'No name',
            color: 'Color {{number}}',
            columns_one: '{{count}} column',
            columns_other: '{{count}} columns',
            tables_one: '{{count}} table',
            tables_other: '{{count}} tables',
            values_one: '{{count}} value',
            values_other: '{{count}} values',
            fields_one: '{{count}} field',
            fields_other: '{{count}} fields',
        },
        inspector: {
            title: 'Properties',
            resize: 'Resize the properties',
            text: 'Text',
            info: 'Info',
            checks: 'Checks',
            schema: 'Schema',
            schemas: 'Schemas',
            location: 'Location',
            views: 'Views',
            null: 'Null',
            key: 'Key',
            standard_types: 'Standard types',
            foreign_key: 'Foreign key to {{column}}',
            materialized: 'Materialized view',
            no_columns: 'No columns yet.',
            no_index_columns: 'No columns chosen',
            no_indexes:
                'No indexes yet. They speed up searching and sorting by a column.',
            no_checks:
                'No checks yet. A check is a rule that every row has to meet.',
            show_table: 'Show {{name}}',
            when_referenced_row_changes: 'When the referenced row changes',
            tables_in_area: 'Tables in this area',
            no_tables_in_area:
                'No tables in this area yet. Drag one into it on the canvas.',
            note_placeholder: 'Write something...',
            used_by: 'Used by',
            not_used: 'No column has this type yet.',
            reads_from: 'reads from',
            value: 'Value',
            add_value: 'Add value',
            remove: 'Remove {{name}}',
            diagram: 'Diagram',
            quick_actions: 'Quick actions',
            nothing_selected:
                'Select something on the canvas to see and edit it here.',
        },
        color_picker: {
            color: 'Color {{number}}',
        },
        select_box: {
            search: 'Search...',
            no_results: 'No results found.',
        },
        add_objects: {
            add: 'Add',
            table: 'Table',
            view: 'View',
            relationship: 'Relationship',
            dependency: 'View dependency',
            area: 'Area',
            note: 'Note',
            custom_type: 'Custom type',
        },
        menu: {
            actions: {
                new: 'New...',
                browse: 'Open...',
                save: 'Save',
                import: 'Import',
                export_sql: 'Export SQL',
                delete_diagram: 'Delete diagram',
                duplicate_diagram: 'Duplicate diagram',
                rename_diagram: 'Rename diagram',
                import_metadata_query: 'Database metadata query',
                import_project: 'From this project',
            },
            edit: {
                edit: 'Edit',
                undo: 'Undo',
                redo: 'Redo',
                clear: 'Clear diagram',
                cut: 'Cut',
                copy: 'Copy',
                paste: 'Paste',
                duplicate: 'Duplicate',
                select_all: 'Select all',
                delete_selected: 'Delete selected',
            },
            view: {
                view: 'View',
                show_cardinality: 'Show cardinality',
                show_field_attributes: 'Show field attributes',
                zoom_on_scroll: 'Zoom on scroll',
                show_views: 'Database views',
                theme: 'Theme',
                show_minimap: 'Show mini map',
                expand_all_tables: 'Expand all tables',
                collapse_all_tables: 'Collapse all tables',
                enter_fullscreen: 'Enter full screen',
                exit_fullscreen: 'Exit full screen',
            },
            help: {
                help: 'Help',
                keyboard_shortcuts: 'Keyboard shortcuts',
                about: 'About {{appName}}',
            },
        },

        delete_diagram_alert: {
            title: 'Delete this diagram?',
            description:
                'The diagram and its file will be deleted from your project.',
            cancel: 'Cancel',
            delete: 'Delete',
        },

        clear_diagram_alert: {
            title: 'Clear this diagram?',
            description:
                'This removes everything from the diagram. You can undo it until you close or reload the page.',
            cancel: 'Cancel',
            clear: 'Clear',
        },

        reorder_diagram_alert: {
            title: 'Arrange all tables?',
            description:
                'Every table gets a new place, so that related tables are close together. You can undo this.',
            reorder: 'Auto arrange',
            cancel: 'Cancel',
        },

        copy_to_clipboard_toast: {
            unsupported: {
                title: 'Copy failed',
                description: 'Clipboard not supported.',
            },
            failed: {
                title: 'Copy failed',
                description: 'Something went wrong. Please try again.',
            },
        },

        theme: {
            system: 'System',
            light: 'Light',
            dark: 'Dark',
        },

        last_saved: 'Last saved',
        save_status: {
            saved: 'Saved',
            saving: 'Saving...',
            error: 'Not saved',
            error_description:
                'Your latest changes could not be saved: {{message}}',
            unknown_error: 'unknown storage error',
        },
        rename_diagram: 'Rename diagram',
        confirm_rename: 'Save name',
        duplicate_diagram: {
            copy_name: '{{name}} (Copy)',
            success: 'Diagram duplicated',
            error: 'The diagram could not be duplicated',
        },
        loading_diagram: 'Loading diagram...',
        select_all: 'Select all',
        clear: 'Clear',
        show_more: 'Show more',
        show_less: 'Show less',
        copy_to_clipboard: 'Copy to clipboard',
        copied: 'Copied!',

        side_panel: {
            reorder: 'Drag to reorder',
            name: 'Name',
            rename: 'Rename',
            more_actions: 'More actions',
            focus_on_canvas: 'Show on canvas',
            change_color: 'Change color',
            tables_section: {
                tables: 'Tables',
                add_table: 'Add table',
                add_view: 'Add view',
                collapse: 'Collapse all',
                all_hidden: 'All tables are hidden',
                show_all: 'Show all',
                sort: {
                    title: 'Sort tables',
                    custom: 'Custom order',
                    name_asc: 'Name (A to Z)',
                    name_desc: 'Name (Z to A)',
                },

                table: {
                    fields: 'Columns',
                    nullable: 'Nullable',
                    primary_key: 'Primary key',
                    indexes: 'Indexes',
                    check_constraints: 'Check constraints',
                    comments: 'Comments',
                    no_comments: 'No comments',
                    add_field: 'Add column',
                    add_index: 'Add index',
                    add_check: 'Add check',
                    index_select_fields: 'Select columns',
                    no_types_found: 'No types found',
                    no_fields_found: 'No columns found',
                    null: 'Null',
                    not_null: 'Not null',
                    comment: 'Comment:',
                    add_unique: 'Add unique constraint',
                    field_name: 'Name',
                    field_type: 'Type',
                    field_actions: {
                        title: 'Column attributes',
                        unique: 'Unique',
                        auto_increment: 'Auto increment',
                        character_length: 'Max length',
                        precision: 'Precision',
                        scale: 'Scale',
                        comments: 'Comments',
                        no_comments: 'No comments',
                        default_value: 'Default value',
                        no_default: 'No default',
                        array: 'Array',
                        optional: 'Optional',
                        no_length: 'No length',
                        max_length: 'MAX',
                        custom_length: 'Custom',
                        delete_field: 'Delete column',
                    },
                    index_actions: {
                        title: 'Index attributes',
                        name: 'Name',
                        unique: 'Unique',
                        index_type: 'Index type',
                        delete_index: 'Delete index',
                    },
                    check_constraint_actions: {
                        expression: 'Expression',
                        placeholder: 'e.g. price > 0',
                        empty: 'No expression yet',
                        delete: 'Delete check constraint',
                    },
                    table_actions: {
                        change_schema: 'Change schema',
                        add_field: 'Add column',
                        add_index: 'Add index',
                        duplicate_table: 'Duplicate table',
                        delete_table: 'Delete table',
                        duplicate_view: 'Duplicate view',
                        delete_view: 'Delete view',
                    },
                },
                empty_state: {
                    title: 'No tables',
                },
            },
            refs_section: {
                add_relationship: 'Add relationship',
                add_dependency: 'Add view dependency',
                relationships: 'Relationships',
                dependencies: 'Dependencies',
                relationship: {
                    cardinality: 'Cardinality',
                    delete_relationship: 'Delete relationship',
                    switch_tables: 'Switch tables',
                    composite:
                        'Part of a composite foreign key with {{count}} columns. Changes apply to all of them.',
                },
                dependency: {
                    delete_dependency: 'Delete dependency',
                },
                empty_state: {
                    title: 'No relationships',
                },
            },

            areas_section: {
                add_area: 'Add area',

                area: {
                    area_actions: {
                        delete_area: 'Delete area',
                    },
                },
                empty_state: {
                    title: 'No areas',
                },
            },

            visuals_section: {
                tabs: {
                    areas: 'Areas',
                    notes: 'Notes',
                },
            },

            notes_section: {
                add_note: 'Add note',
                empty_state: {
                    title: 'No notes',
                },
                note: {
                    empty_note: 'Empty note',
                    note_actions: {
                        edit_content: 'Edit content',
                        delete_note: 'Delete note',
                    },
                },
            },

            custom_types_section: {
                custom_types: 'Custom types',
                new_type: 'New type',
                empty_state: {
                    title: 'No custom types',
                },
                custom_type: {
                    kind: 'Kind',
                    enum_values: 'Values',
                    composite_fields: 'Fields',
                    no_fields: 'No fields defined',
                    no_values: 'No enum values defined',
                    field_name_placeholder: 'Field name',
                    field_type_placeholder: 'Select type',
                    add_field: 'Add field',
                    custom_type_actions: {
                        highlight_fields: 'Highlight columns',
                        clear_field_highlight: 'Clear highlight',
                    },
                    delete_custom_type: 'Delete type',
                },
            },
        },

        toolbar: {
            zoom_in: 'Zoom in',
            zoom_out: 'Zoom out',
            show_all: 'Show all',
            undo: 'Undo',
            redo: 'Redo',
            reorder_diagram: 'Auto arrange diagram',
            highlight_overlapping_tables: 'Highlight overlapping tables',
            custom_type_highlight_tooltip:
                'Highlighting "{{typeName}}" - Click to clear',
            label: 'Canvas tools',
            reset_zoom: 'Zoom {{zoom}} - click for 100%',
            show_minimap: 'Show mini map',
            hide_minimap: 'Hide mini map',
            fullscreen: 'Full screen',
            exit_fullscreen: 'Exit full screen',
            status_bar: 'Status bar',
            table_count_one: '{{count}} table',
            table_count_other: '{{count}} tables',
            view_count_one: '{{count}} view',
            view_count_other: '{{count}} views',
            relationship_count_one: '{{count}} relationship',
            relationship_count_other: '{{count}} relationships',
            overlapping_table_count: '{{count}} tables overlap',
        },

        dialog: {
            close: 'Close',
        },

        new_diagram_dialog: {
            title: 'New diagram',
            welcome: {
                title: 'Welcome to {{appName}}',
                description:
                    'Draw a database schema or import the one you have. It is saved as a file in your project.',
            },
            database_selection: {
                title: 'What is your database?',
                description:
                    'Select a database, then start empty or import an existing schema.',
            },
            start: {
                title: 'How do you want to start?',
                empty_description: 'A blank canvas to add tables to.',
                project: 'From this project',
                project_description:
                    'Use its migrations, schema files or database, whatever ORM it has.',
                query_description:
                    'Run one query in {{database}} and paste what it returns.',
                query_editions: 'Or for',
                ddl_description:
                    'Paste or open a script with CREATE statements, such as a dump without data.',
                dbml_description:
                    'Paste or open a schema in Database Markup Language.',
                json_description:
                    'Open a diagram that was saved as a JSON file.',
            },
            methods: {
                project: 'Project',
                query: 'Metadata query',
                ddl: 'SQL script',
                dbml: 'DBML',
            },

            import_database: {
                title: 'Import your database',
                description:
                    'Your schema is read on this computer and sent nowhere.',
                method: 'What to import',
                database_edition: 'Database edition',
                regular_edition: 'Regular',
                client: 'Where to run it',
                db_client: 'DB client',
                step_1: 'Run this script in your database:',
                step_2: 'Paste the result into the editor, or open the file you saved it to.',
                ssms_instructions: {
                    button_text: 'SSMS Instructions',
                    title: 'Instructions',
                    step_1: 'Go to <key>Tools</key> › <key>Options</key> › <key>Query Results</key> › <key>SQL Server</key> › <key>Results to Grid</key>.',
                    step_2: 'If you\'re using "Results to Grid," change the Maximum Characters Retrieved for Non-XML data (set to 9999999).',
                    step_3: 'Open a new query window and run the script again.',
                },
                ddl_steps: {
                    generic:
                        'Paste CREATE TABLE, CREATE VIEW and ALTER TABLE statements. The SQL dialect is detected from the script.',
                    install: 'Install {{tool}}. It comes with {{database}}.',
                    install_sqlite: 'Install sqlite3.',
                    install_mariadb:
                        'Install mariadb-dump. It comes with MariaDB, before version 10.5 under the name mysqldump.',
                    run_command:
                        'Change the host, port, user and database name in this command and run it in your terminal:',
                    run_sqlite:
                        'Put the path of your database file into this command and run it in your terminal:',
                    run_clickhouse:
                        'Change the host and the database (default) in this command and run it in your terminal. Add --user and --password if your server asks for them.',
                    run_cockroachdb:
                        'Or change the user, host, port and database name in this command and run it in your terminal:',
                    run_oracle: 'Run these three commands, each on one line:',
                    query_cockroachdb:
                        'Run this query in your SQL client. It returns one value: copy all of it and paste it here.',
                    query_snowflake:
                        'Put your database and schema into this query and run it in a worksheet:',
                    query_bigquery:
                        'Put your project and dataset into this query and run it in the BigQuery console:',
                    connect_ssms:
                        'Connect to your server with SQL Server Management Studio (SSMS).',
                    open_ssms_scripts:
                        'Right-click the database and choose <key>Tasks</key> › <key>Generate Scripts</key>.',
                    select_ssms_objects:
                        'Select specific database objects: Tables and Views.',
                    set_ssms_options:
                        'On the next page click <key>Advanced</key>, set <key>Script Indexes</key> to True, and choose to open the script in a new query window.',
                    connect_oracle:
                        'Connect with SQL*Plus or SQLcl as the owner of the tables.',
                    open_file:
                        'Open the file schema_export.sql here, or copy all of it and paste it.',
                    paste_script: 'Copy the whole script and paste it here.',
                    paste_statements:
                        'Copy the statements it prints and paste them here.',
                    paste_value:
                        'It returns one value: copy all of it and paste it here.',
                },
                dbml_step:
                    'Open a .dbml file, or paste your DBML (Database Markup Language) into the editor.',
                dbml_example: 'Example',
                editor: {
                    query: 'Query result',
                    empty: {
                        project:
                            'Choose a schema of your project to see it here',
                        query: 'Paste the result of the query here, or drop a file',
                        ddl: 'Paste an SQL script here, or drop a file',
                        dbml: 'Paste DBML here, or drop a file',
                    },
                    drop: 'Drop the file to open it',
                },
                project: {
                    files: 'Schema files',
                    no_files:
                        'Found no SQL migrations, SQL scripts, Prisma schema or DBML file.',
                    not_complete:
                        'This project is very large, so not all of its folders were searched.',
                    kinds: {
                        prisma_one: 'Prisma schema',
                        prisma_other: 'Prisma schema, {{count}} files',
                        migrations_one: '{{count}} SQL migration',
                        migrations_other: '{{count}} SQL migrations',
                        sql_one: 'SQL script',
                        sql_other: 'SQL scripts',
                        dbml_one: 'DBML',
                        dbml_other: 'DBML',
                    },
                    recommended: 'Recommended',
                    same_tables:
                        'The same tables as {{path}}. Import only one of them.',
                    databases: 'Databases',
                    databases_hint:
                        'Works with any ORM: the tables are read from the running database, and only when you choose it. Nothing in it is changed.',
                    address: 'Another database',
                    address_hint:
                        'An address, or the path of an SQLite file. It is not saved.',
                    read: 'Read',
                },
                line: 'Line {{line}}',
                more_errors_one: '{{count}} more error',
                more_errors_other: '{{count}} more errors',
                syntax_errors:
                    'The script has syntax errors that can be fixed automatically.',
                auto_fix: 'Fix automatically',
                auto_fixed:
                    'The syntax errors were fixed. The script is ready to import.',
                status: {
                    ready: 'Ready to import',
                    tables: 'Tables: {{number}}',
                    columns: 'Columns: {{number}}',
                    relationships: 'Relationships: {{number}}',
                    views: 'Views: {{number}}',
                    warnings: 'Warnings: {{number}}',
                },
                query_problem: {
                    cut_off:
                        'The result is not complete: it breaks off in the middle. Many database tools shorten long values. Raise that limit or save the result to a file, then paste all of it.',
                    no_tables:
                        'The result contains no tables. The query reads the database you are connected to: select the one with your tables and run it again.',
                    is_query:
                        'This is the query, not its result. Run it in your database, then paste what it returns.',
                    other_method:
                        'This is not the result of the query. Choose "{{method}}" to import it.',
                    other_database:
                        'This result comes from {{found}}, but {{expected}} is selected. Run the query shown here in {{expected}}, or create a new diagram for {{found}}.',
                    not_a_result:
                        'This is not the result of the query. Run the query shown here and paste everything it returns.',
                },
                other_script:
                    'This looks like a script for {{found}}, but {{expected}} is selected, so parts of it can be read wrong. Create a new diagram for {{found}} to import it.',
                open_file: 'Open file',
                file_too_large:
                    'This file is larger than {{max}} MB. Export the database without its data and open that file.',
                import_failed:
                    'The import failed. Check the script and try again.',
                psql_note:
                    'Replace HOST_NAME, PORT, USER_NAME and DATABASE_NAME and run it in your terminal. The result goes to the file output.json: open that file here.',
                wrangler_note:
                    'Install Wrangler with "npm install -g wrangler" if needed and sign in with "wrangler login". Replace YOUR_DB_NAME, run it in your terminal and copy the whole output. For the database of a local "wrangler dev", write --local instead of --remote.',
                untested_note:
                    'This query has not been run on a real {{database}} server yet. If it fails, choose "SQL script".',
                oracle_note:
                    'Needs Oracle 18c or later. The query reads the current schema.',
                snowflake_note:
                    'Select your database first (USE DATABASE my_db;). The query only reads metadata.',
                bigquery_note:
                    'Replace every your_project.your_dataset with your project and dataset before running. The query only reads INFORMATION_SCHEMA.',
            },

            select_tables: {
                title: 'Select tables to import',
                description:
                    'Choose what you need: a smaller diagram is easier to read.',
                limit: 'At most {{max}} can be imported at once.',
                search: 'Search by name',
                all_tables: 'All tables: {{number}}',
                all_views: 'All views: {{number}}',
                selected: 'Selected: {{number}}',
                no_results: 'Nothing matches "{{search}}".',
            },
            import_from_file: 'Import from file',
            back: 'Back',
            empty_diagram: 'Empty diagram',
            import: 'Import',
        },

        open_diagram_dialog: {
            title: 'Open diagram',
            description: 'Select a diagram to open from the list below.',
            table_columns: {
                name: 'Name',
                last_modified: 'Last modified',
                tables_count: 'Tables',
            },
            cancel: 'Cancel',
            open: 'Open',
            new_database: 'New diagram',
            database_column: 'Database',
            search_placeholder: 'Search by name',
            empty: 'There are no diagrams in this project yet.',
            no_results: 'No diagrams match "{{search}}".',
            load_error: 'Your diagrams could not be loaded.',
            current: 'Open now',
            name_label: 'Diagram name',
            copy_name: '{{name}} (Copy)',
            action_error: 'That did not work',

            diagram_actions: {
                label: 'Actions for {{name}}',
                open: 'Open',
                rename: 'Rename',
                duplicate: 'Duplicate',
                delete: 'Delete',
            },

            delete_alert: {
                title: 'Delete "{{name}}"?',
                description:
                    'The diagram and its file will be deleted from your project.',
                cancel: 'Cancel',
                delete: 'Delete',
            },
        },

        storage: {
            save_failed: 'Your changes are not saved',
            create_failed: 'The diagram could not be created',
            open_failed: 'The diagram could not be opened',
            unreadable_files: 'Some diagram files cannot be read',
            not_found: {
                title: 'Diagram not found',
                description:
                    'There is no file for this diagram in your project. It may have been deleted, or be on another Git branch.',
            },
            updated_elsewhere:
                'Updated with changes made to the file or in another tab',
            deleted_elsewhere: {
                title: 'This diagram is no longer in your project',
                description:
                    'It was deleted, or it is on another Git branch. You can put it back from this tab, or close it here as well.',
                restore: 'Put it back',
                close: 'Close diagram',
            },
            errors: {
                unreachable:
                    'the development server does not answer. Your changes are saved once it runs again; keep this tab open until then.',
                unreadable_file:
                    'a diagram file in your project cannot be read. It may contain a merge conflict; the terminal and the list of diagrams say more.',
                file_error:
                    'the file could not be read or written. The terminal of your development server says why.',
                diagram_missing: 'its file no longer exists in your project.',
                unknown:
                    'the development server reported a problem. Its terminal may say more.',
            },
        },

        export_sql_dialog: {
            title: 'Export SQL',
            description: 'Your diagram as a {{databaseType}} script.',
            download: 'Download .sql',
            warnings: 'Review before running',
            empty: 'There is nothing to export yet. Add a table first.',
            error: {
                message: 'The SQL script could not be generated.',
            },
        },

        create_relationship_dialog: {
            title: 'Create relationship',
            primary_table: 'Primary table',
            primary_field: 'Primary field',
            referenced_table: 'Related table',
            referenced_field: 'Related field',
            primary_table_placeholder: 'Select table',
            primary_field_placeholder: 'Select field',
            referenced_table_placeholder: 'Select table',
            referenced_field_placeholder: 'Select field',
            no_tables_found: 'No tables found',
            no_fields_found: 'No fields found',
            description:
                'The related field holds the foreign key that points to the primary field.',
            name: 'Name',
            cardinality: 'Cardinality',
            errors: {
                incompatible_types:
                    '{{primaryField}} ({{primaryType}}) and {{relatedField}} ({{relatedType}}) have incompatible types.',
                same_field: 'A field cannot be related to itself.',
                already_exists: 'These two fields are already related.',
                name_in_use:
                    'This name is already used between these tables. Creating it adds the field to that composite foreign key.',
            },
            create: 'Create',
            cancel: 'Cancel',
        },

        create_dependency_dialog: {
            title: 'Add view dependency',
            description: 'Record which table or view a view reads from.',
            view: 'View',
            depends_on: 'Depends on',
            select_view: 'Select view',
            select_table: 'Select table or view',
            no_views: 'This diagram has no views yet. Add a view first.',
            not_found: 'Nothing found',
            already_exists: 'This dependency already exists.',
            create: 'Create',
            cancel: 'Cancel',
        },

        referential_actions: {
            on_delete: 'On delete',
            on_update: 'On update',
            default: 'Database default',
            many_to_many:
                'Many-to-many relationships have no foreign key, so actions do not apply.',
            unsupported:
                '{{database}} has no foreign keys. This relationship only documents the diagram.',
        },

        import_database_dialog: {
            title: 'Import to current diagram',
            description:
                'The new tables go to the right of the existing ones. One undo takes them away again.',
            nothing_to_import: 'The script contains no tables to import.',
            warnings_title: 'Imported with {{count}} warning(s)',
        },

        export_image_dialog: {
            title: 'Export image',
            description: 'Choose the scale factor for export:',
            scale_1x: '1x (low quality)',
            scale_2x: '2x (normal quality)',
            scale_4x: '4x (best quality)',
            cancel: 'Cancel',
            export: 'Export',
            advanced_options: 'Advanced options',
            pattern: 'Include background pattern',
            pattern_description: 'Add subtle grid pattern to background.',
            transparent: 'Transparent background',
            transparent_description: 'Remove background color from image.',
            large_svg_warning: 'Large diagram: SVG export may take a while.',
            error_title: 'Image export failed',
            error_no_canvas: 'The diagram canvas is not available.',
            error_empty: 'The diagram is empty, so there is nothing to export.',
            error_unknown: 'The image could not be created.',
            scale_reduced:
                'The diagram is too large for the chosen scale, so it was exported at {{scale}}x.',
        },

        new_table_schema_dialog: {
            title: 'Select schema',
            description:
                'Multiple schemas are currently displayed. Select one for the new table.',
            cancel: 'Cancel',
            confirm: 'Confirm',
        },

        update_table_schema_dialog: {
            title: 'Change schema',
            description: 'Update table "{{tableName}}" schema',
            cancel: 'Cancel',
            confirm: 'Change',
        },

        create_table_schema_dialog: {
            title: 'Create new schema',
            description:
                'No schemas exist yet. Create your first schema to organize your tables.',
            select_existing: 'Existing schema',
            create_new: 'New schema',
            name: 'Schema name',
            name_placeholder: 'For example "{{name}}"',
            create: 'Create',
            cancel: 'Cancel',
        },

        import_diagram_dialog: {
            title: 'Import diagram',
            description: 'Import a diagram from a JSON file.',
            choose_file: 'Choose a JSON file or drop it here',
            choose_other_file: 'Choose another file or drop it here',
            drop_file: 'Drop the file to use it',
            remove_file: 'Remove {{name}}',
            file_type_not_supported:
                'File type not supported. Choose a file that ends with {{extensions}}.',
            cancel: 'Cancel',
            import: 'Import',
            error: {
                title: 'Error importing diagram',
                description:
                    'The diagram JSON is invalid. Please check the JSON and try again.',
                read_failed: 'The file could not be read.',
            },
            repaired: 'Diagram imported with repairs',
        },

        export_dbml: {
            failed: 'Could not export DBML',
            downloaded_with_warnings: 'DBML downloaded with omissions',
            download: 'Download .dbml',
        },

        dbml_editor: {
            read_only_hint:
                'The canvas is read-only until you accept or undo your changes.',
            edit_discarded: {
                title: 'DBML edit discarded',
                description:
                    'The diagram has changed since you typed it. You can copy your text and paste it again.',
                copy: 'Copy text',
            },
        },

        import_dbml_dialog: {
            error: {
                description: 'Failed to parse DBML. Please check the syntax.',
            },
        },
        keyboard_shortcuts_dialog: {
            title: 'Keyboard shortcuts',
            description:
                'Shortcuts are ignored while you are typing in a text field.',
            actions: {
                redo: 'Redo',
                undo: 'Undo',
                open_diagram: 'Open diagram',
                save_diagram: 'Save diagram',
                toggle_side_panel: 'Show or hide the side panel',
                show_all: 'Fit the whole diagram in view',
                toggle_theme: 'Switch between light and dark theme',
                toggle_filter: 'Filter tables on the canvas',
                copy: 'Copy the selection',
                cut: 'Cut the selection',
                paste: 'Paste',
                duplicate: 'Duplicate the selection',
                select_all: 'Select everything on the canvas',
                delete: 'Delete the selection',
                toggle_fullscreen: 'Enter or exit full screen',
                zoom_in: 'Zoom in',
                zoom_out: 'Zoom out',
                show_shortcuts: 'Show keyboard shortcuts',
            },
        },

        about_dialog: {
            title: 'About {{appName}}',
            version: 'Version {{version}}',
            privacy:
                'Your diagrams are files in your project. The editor sends nothing anywhere except to your own development server.',
            attribution:
                'Contains code from other open-source projects. See the <notice>notices</notice>.',
            license:
                'Free software, licensed under the {{licenseName}} (AGPL-3.0). It comes with no warranty.',
            source_code: 'Source code',
        },

        relationship_type: {
            one_to_one: 'One to one',
            one_to_many: 'One to many',
            many_to_one: 'Many to one',
            many_to_many: 'Many to many',
        },

        canvas_context_menu: {
            new_table: 'New table',
            new_view: 'New view',
            new_relationship: 'New relationship',
            new_area: 'New area',
            new_note: 'New note',
            paste: 'Paste here',
            select_all: 'Select all',
            copy: 'Copy',
            cut: 'Cut',
            duplicate: 'Duplicate',
            delete: 'Delete',
            color: 'Color',
            expand: 'Show all columns',
            collapse: 'Show fewer columns',
            import_sql_dbml: 'Import SQL/DBML',
            arrange_area: 'Arrange tables in area',
            selected_count_one: '{{count}} item selected',
            selected_count_other: '{{count}} items selected',
        },

        table_node_context_menu: {
            edit_table: 'Edit table',
            add_relationship: 'Add relationship',
            move_to_area: 'Move to area',
            no_area: 'No area',
        },

        canvas: {
            all_tables_hidden: 'All tables are hidden',
            show_all_tables: 'Show all',
            out_of_view: 'Your diagram is out of view',
            start: {
                title: 'Start your diagram',
                description:
                    'Draw the first table yourself, or bring a schema that you already have.',
                add_table: 'Add table',
                import: 'Import SQL or DBML',
                hint_scroll_pans:
                    'Scroll or drag to move around. Hold {{key}} and scroll to zoom.',
                hint_scroll_zooms: 'Drag to move around. Scroll to zoom.',
                hint_touch: 'Drag to move around. Pinch to zoom.',
            },
            open_in_side_panel: 'Show properties',
            widen_table: 'Widen table',
            narrow_table: 'Narrow table',
            edit_column: 'Edit {{name}}',
            table_name: 'Table name',
            select_schema: 'Select schema',
            create_schema: 'Create new schema',
            new_schema_name: 'Name of the new schema',
            diff_status: {
                added: 'New',
                removed: 'Deleted',
                changed: 'Modified',
            },
            rename_area: 'Rename area',
            save_area_name: 'Save area name',
            edit_note: 'Edit note',
            delete_note: 'Delete note',
            note_placeholder: 'Write something. Markdown works, too.',
            empty_note: 'Double-click to write something.',
            edit_relationship: 'Edit relationship',
            delete_relationship: 'Delete relationship',
            composite_columns_one: '{{count}} column',
            composite_columns_other: '{{count}} columns',
            relationship_type: 'Type',
            select_target_field: 'Select a target column',
            search_or_create_column: 'Search or create...',
            create_column: 'Create "{{name}}"',
            no_compatible_columns:
                'This table has no column of the same type. Type a name to create one.',
            create_relationship_failed: 'The relationship could not be created',
            close: 'Close',
            minimap: 'Mini map: drag to pan, scroll to zoom, click to go there',
            incompatible_types_title: 'Field types are not compatible',
            incompatible_types_description:
                'Relationships can only be created between compatible field types',
            nothing_to_paste: 'Nothing to paste',
            paste_types_converted_one:
                '{{count}} column type was converted for this database',
            paste_types_converted_other:
                '{{count}} column types were converted for this database',
        },

        snap_to_grid_tooltip: 'Snap to grid (hold {{key}})',

        tool_tips: {
            double_click_to_edit: 'Double-click to edit',
        },

        language_select: {
            change_language: 'Language',
        },

        not_found_page: {
            title: 'Page not found',
            description:
                'There is nothing at this address. Your diagrams are still saved in your project.',
            go_home: 'Open the editor',
        },

        route_error: {
            title: 'Something went wrong',
            description:
                'Changes that were already saved are still in your project. Reload the page to continue.',
            reload: 'Reload',
        },

        on: 'On',
        off: 'Off',
    },
};

export const enMetadata: LanguageMetadata = {
    name: 'English',
    nativeName: 'English',
    code: 'en',
};
