import type { LanguageMetadata, LanguageTranslation } from '../types';

export const te: LanguageTranslation = {
    translation: {
        top_bar: {
            new_diagram: 'కొత్తది',
            browse: 'తెరవు',
        },
        menu: {
            actions: {
                new: 'కొత్తది...',
                browse: 'అన్ని డేటాబేస్‌లు...',
                save: 'సేవ్',
                import: 'డేటాబేస్‌ను దిగుమతి చేసుకోండి',
                export_sql: 'SQL ఎగుమతి',
                delete_diagram: 'తొలగించండి',
            },
            edit: {
                edit: 'సవరించు',
                undo: 'తిరిగి చేయు',
                redo: 'మరలా చేయు',
                clear: 'తొలగించు',
            },
            view: {
                view: 'కாணండి',
                show_cardinality: 'కార్డినాలిటీని చూపించండి',
                show_field_attributes: 'ఫీల్డ్ గుణాలను చూపించు',
                zoom_on_scroll: 'స్క్రోల్‌పై జూమ్',
                show_views: 'డేటాబేస్ వ్యూలు',
                theme: 'థీమ్',
                // TODO: Translate
                show_minimap: 'Show Mini Map',
            },
            help: {
                help: 'సహాయం',
            },
        },

        delete_diagram_alert: {
            title: 'చిత్రం తొలగించండి',
            description:
                'ఈ చర్యను తిరిగి చేయలేరు. ఇది చిత్రాన్ని శాశ్వతంగా తొలగిస్తుంది.',
            cancel: 'రద్దు',
            delete: 'తొలగించు',
        },

        clear_diagram_alert: {
            title: 'చిత్రాన్ని తొలగించు',
            description:
                'ఈ చర్యను తిరిగి చేయలేరు. ఇది చిత్రంలో ఉన్న అన్ని డేటాను శాశ్వతంగా తొలగిస్తుంది.',
            cancel: 'రద్దు',
            clear: 'తొలగించు',
        },

        reorder_diagram_alert: {
            title: 'చిత్రాన్ని స్వయంచాలకంగా అమర్చండి',
            description:
                'ఈ చర్య చిత్రంలోని అన్ని పట్టికలను పునఃస్థాపిస్తుంది. మీరు కొనసాగించాలనుకుంటున్నారా?',
            reorder: 'స్వయంచాలకంగా అమర్చండి',
            cancel: 'రద్దు',
        },

        copy_to_clipboard_toast: {
            unsupported: {
                title: 'కాపీ విఫలమైంది',
                description: 'క్లిప్‌బోర్డ్ మద్దతు ఇవ్వదు',
            },
            failed: {
                title: 'కాపీ విఫలమైంది',
                description: 'ఏదో తప్పు జరిగింది. దయచేసి మళ్లీ ప్రయత్నించండి.',
            },
        },

        theme: {
            system: 'సిస్టమ్',
            light: 'హালకా',
            dark: 'నలుపు',
        },

        last_saved: 'చివరిగా సేవ్ చేయబడిన',
        loading_diagram: 'చిత్రం లోడ్ అవుతోంది...',
        select_all: 'అన్ని ఎంచుకోండి',
        clear: 'తొలగించు',
        show_more: 'మరింత చూపించు',
        show_less: 'తక్కువ చూపించు',
        copy_to_clipboard: 'క్లిప్బోర్డుకు కాపీ చేయండి',
        copied: 'కాపీ చేయబడింది!',

        side_panel: {
            tables_section: {
                tables: 'పట్టికలు',
                add_table: 'పట్టికను జోడించు',
                add_view: 'వ్యూ జోడించండి',
                collapse: 'అన్ని కూల్ చేయి',
                all_hidden: 'అన్ని పట్టికలు దాచబడ్డాయి',
                show_all: 'అన్ని చూపించు',

                table: {
                    fields: 'ఫీల్డులు',
                    nullable: 'నల్వాలు?',
                    primary_key: 'ప్రాథమిక కీ',
                    indexes: 'ఇండెక్సులు',
                    check_constraints: 'తనిఖీ పరిమితులు',
                    comments: 'వ్యాఖ్యలు',
                    no_comments: 'వ్యాఖ్యలు లేవు',
                    add_field: 'ఫీల్డ్ జోడించు',
                    add_index: 'ఇండెక్స్ జోడించు',
                    add_check: 'తనిఖీ జోడించు',
                    index_select_fields: 'ఫీల్డ్స్ ఎంచుకోండి',
                    no_types_found: 'ప్రకృతులు కనుగొనబడలేదు',
                    field_name: 'పేరు',
                    field_type: 'ప్రకృతి',
                    field_actions: {
                        title: 'ఫీల్డ్ గుణాలు',
                        unique: 'అద్వితీయ',
                        auto_increment: 'ఆటో ఇంక్రిమెంట్',
                        comments: 'వ్యాఖ్యలు',
                        no_comments: 'వ్యాఖ్యలు లేవు',
                        delete_field: 'ఫీల్డ్ తొలగించు',
                        // TODO: Translate
                        default_value: 'Default Value',
                        no_default: 'No default',
                        // TODO: Translate
                        character_length: 'Max Length',
                        precision: 'సూక్ష్మత',
                        scale: 'స్కేల్',
                    },
                    index_actions: {
                        title: 'ఇండెక్స్ గుణాలు',
                        name: 'పేరు',
                        unique: 'అద్వితీయ',
                        index_type: 'ఇండెక్స్ రకం',
                        delete_index: 'ఇండెక్స్ తొలగించు',
                    },
                    check_constraint_actions: {
                        expression: 'వ్యక్తీకరణ',
                        delete: 'పరిమితిని తొలగించు',
                    },
                    table_actions: {
                        change_schema: 'స్కీమాను మార్చు',
                        add_field: 'ఫీల్డ్ జోడించు',
                        add_index: 'ఇండెక్స్ జోడించు',
                        // TODO: Translate
                        duplicate_table: 'Duplicate Table',
                        delete_table: 'పట్టికను తొలగించు',
                    },
                },
                empty_state: {
                    title: 'పట్టికలు లేవు',
                },
            },
            refs_section: {
                add_relationship: 'సంబంధం జోడించు',
                relationships: 'సంబంధాలు',
                dependencies: 'ఆధారాలు',
                relationship: {
                    cardinality: 'కార్డినాలిటీ',
                    delete_relationship: 'సంబంధం తొలగించు',
                    switch_tables: 'పట్టికలను మార్చు',
                },
                dependency: {
                    delete_dependency: 'ఆధారాన్ని తొలగించు',
                },
                empty_state: {
                    title: 'సంబంధాలు లేవు',
                },
            },

            areas_section: {
                add_area: 'ప్రాంతం జోడించండి',

                area: {
                    area_actions: {
                        delete_area: 'ప్రాంతాన్ని తొలగించండి',
                    },
                },
                empty_state: {
                    title: 'ప్రాంతాలు లేవు',
                },
            },

            visuals_section: {
                tabs: {
                    areas: 'ప్రాంతాలు',
                    notes: 'గమనికలు',
                },
            },

            notes_section: {
                add_note: 'గమనిక జోడించండి',
                empty_state: {
                    title: 'గమనికలు లేవు',
                },
                note: {
                    empty_note: 'ఖాళీ గమనిక',
                    note_actions: {
                        edit_content: 'కంటెంట్‌ను సవరించండి',
                        delete_note: 'గమనికను తొలగించండి',
                    },
                },
            },

            custom_types_section: {
                custom_types: 'అనుకూల రకాలు',
                new_type: 'కొత్త రకం',
                empty_state: {
                    title: 'అనుకూల రకాలు లేవు',
                },
                custom_type: {
                    kind: 'రకం',
                    enum_values: 'Enum విలువలు',
                    composite_fields: 'ఫీల్డ్‌లు',
                    no_fields: 'ఫీల్డ్‌లు నిర్వచించబడలేదు',
                    no_values: 'ఏ enum విలువలు నిర్వచించబడలేదు',
                    field_name_placeholder: 'ఫీల్డ్ పేరు',
                    field_type_placeholder: 'రకాన్ని ఎంచుకోండి',
                    add_field: 'ఫీల్డ్ జోడించండి',
                    custom_type_actions: {
                        highlight_fields: 'ఫీల్డ్‌లను హైలైట్ చేయండి',
                        clear_field_highlight: 'హైలైట్ తొలగించండి',
                    },
                    delete_custom_type: 'రకాన్ని తొలగించండి',
                },
            },
        },

        toolbar: {
            zoom_in: 'జూమ్ ఇన్',
            zoom_out: 'జూమ్ అవుట్',
            show_all: 'అన్ని చూపించు',
            undo: 'తిరిగి చేయు',
            redo: 'మరలా చేయు',
            reorder_diagram: 'చిత్రాన్ని స్వయంచాలకంగా అమర్చండి',
            custom_type_highlight_tooltip:
                'Highlighting "{{typeName}}" - Click to clear',
            highlight_overlapping_tables: 'అవకాశించు పట్టికలను హైలైట్ చేయండి',
        },

        new_diagram_dialog: {
            database_selection: {
                title: 'మీ డేటాబేస్ ఏమిటి?',
                description:
                    'ప్రతి డేటాబేస్‌కు ప్రత్యేక లక్షణాలు మరియు సామర్థ్యాలు ఉంటాయి.',
            },

            import_database: {
                title: 'మీ డేటాబేస్‌ను దిగుమతి చేసుకోండి',
                database_edition: 'డేటాబేస్ ఎడిషన్:',
                step_1: 'ఈ స్క్రిప్ట్ను మీ డేటాబేస్‌లో అమలు చేయండి:',
                step_2: 'స్క్రిప్ట్ ఫలితాన్ని ఇక్కడ పేస్ట్ చేయండి →',
                ssms_instructions: {
                    button_text: 'SSMS సూచనల్ని చూపించు',
                    title: 'సూచనలు',
                    step_1: 'Tools > Options > Query Results > SQL Server కు వెళ్ళండి.',
                    step_2: 'మీరు "Results to Grid" ఉపయోగిస్తే, Maximum Characters Retrieved for Non-XML డేటా (9999999 కు సెట్ చేయండి) మార్చండి.',
                },
                status: {
                    ready: 'దిగుమతికి సిద్ధంగా ఉంది',
                    tables: 'టేబల్‌లు: {{number}}',
                    columns: 'నిలువు వరుసలు: {{number}}',
                    relationships: 'సంబంధాలు: {{number}}',
                    views: 'వ్యూలు: {{number}}',
                    warnings: 'హెచ్చరికలు: {{number}}',
                },
                query_problem: {
                    cut_off:
                        'ఫలితం అసంపూర్ణంగా ఉంది: అది మధ్యలో ఆగిపోయింది. చాలా డేటాబేస్ సాధనాలు పొడవైన విలువలను కుదిస్తాయి. ఆ పరిమితిని పెంచండి లేదా ఫలితాన్ని ఫైల్‌లో సేవ్ చేసి, మొత్తం అతికించండి.',
                    no_tables:
                        'ఫలితంలో టేబల్‌లు లేవు. క్వెరీ మీరు కనెక్ట్ అయిన డేటాబేస్‌ను చదువుతుంది: మీ టేబల్‌లు ఉన్న డేటాబేస్‌ను ఎంచుకుని మళ్లీ అమలు చేయండి.',
                    is_query:
                        'ఇది క్వెరీ, దాని ఫలితం కాదు. దీన్ని మీ డేటాబేస్‌లో అమలు చేసి, వచ్చినదాన్ని అతికించండి.',
                    other_method:
                        'ఇది క్వెరీ ఫలితం కాదు. దీన్ని దిగుమతి చేయడానికి "{{method}}" ఎంచుకోండి.',
                    other_database:
                        'ఈ ఫలితం {{found}} నుండి వచ్చింది, కానీ {{expected}} ఎంపికై ఉంది. ఇక్కడ చూపిన క్వెరీని {{expected}}లో అమలు చేయండి, లేదా {{found}} కోసం కొత్త చిత్రాన్ని సృష్టించండి.',
                    not_a_result:
                        'ఇది క్వెరీ ఫలితం కాదు. ఇక్కడ చూపిన క్వెరీని అమలు చేసి, వచ్చినదంతా అతికించండి.',
                },
                other_script:
                    'ఇది {{found}} కోసం రాసిన స్క్రిప్ట్‌లా ఉంది, కానీ {{expected}} ఎంపికై ఉంది, కాబట్టి దీనిలోని కొన్ని భాగాలు తప్పుగా చదవబడవచ్చు. దీన్ని దిగుమతి చేయడానికి {{found}} కోసం కొత్త చిత్రాన్ని సృష్టించండి.',
                open_file: 'ఫైల్ తెరవండి',
                file_too_large:
                    'ఈ ఫైల్ {{max}} MB కంటే పెద్దది. డేటా లేకుండా డేటాబేస్‌ను ఎగుమతి చేసి, ఆ ఫైల్‌ను తెరవండి.',
                import_failed:
                    'దిగుమతి విఫలమైంది. స్క్రిప్ట్‌ను తనిఖీ చేసి మళ్లీ ప్రయత్నించండి.',
            },
            select_tables: {
                title: 'దిగుమతి చేయాల్సిన టేబల్‌లను ఎంచుకోండి',
                limit: 'ఒకేసారి గరిష్ఠంగా {{max}} దిగుమతి చేయవచ్చు.',
                search: 'పేరుతో వెతకండి',
                all_tables: 'అన్ని టేబల్‌లు: {{number}}',
                all_views: 'అన్ని వ్యూలు: {{number}}',
                selected: 'ఎంచుకున్నవి: {{number}}',
                no_results: '"{{search}}"కు ఏదీ సరిపోలలేదు.',
            },
            // TODO: Translate
            import_from_file: 'Import from File',
            back: 'తిరుగు',
            empty_diagram: 'ఖాళీ డేటాబేస్',
            import: 'డిగుమతి',
        },

        open_diagram_dialog: {
            title: 'డేటాబేస్ తెరవండి',
            description: 'కింద ఉన్న జాబితా నుండి చిత్రాన్ని ఎంచుకోండి.',
            table_columns: {
                name: 'పేరు',
                last_modified: 'చివరి సవరణ',
                tables_count: 'పట్టికలు',
            },
            cancel: 'రద్దు',
            open: 'తెరవు',
            new_database: 'కొత్త డేటాబేస్',

            diagram_actions: {
                open: 'తెరవు',
                duplicate: 'నకలు',
                delete: 'తొలగించు',
            },
        },

        create_relationship_dialog: {
            title: 'సంబంధం సృష్టించు',
            primary_table: 'ప్రాథమిక పట్టిక',
            primary_field: 'ప్రాథమిక ఫీల్డ్',
            referenced_table: 'సూచించబడిన పట్టిక',
            referenced_field: 'సూచించబడిన ఫీల్డ్',
            primary_table_placeholder: 'పట్టిక ఎంచుకోండి',
            primary_field_placeholder: 'ఫీల్డ్ ఎంచుకోండి',
            referenced_table_placeholder: 'పట్టిక ఎంచుకోండి',
            referenced_field_placeholder: 'ఫీల్డ్ ఎంచుకోండి',
            no_tables_found: 'ఏ పట్టికలు కూడా కనుగొనబడలేదు',
            no_fields_found: 'ఏ ఫీల్డ్‌లు కనుగొనబడలేదు',
            create: 'సృష్టించు',
            cancel: 'రద్దు',
        },

        import_database_dialog: {
            title: 'ప్రస్తుత చిత్రానికి దిగుమతి చేయండి',
        },

        export_image_dialog: {
            title: 'చిత్రం ఎగుమతి',
            description: 'ఎగుమతి కోసం స్కేల్ ఫ్యాక్టర్ ఎంచుకోండి:',
            scale_1x: '1x (తక్కువ నాణ్యత)',
            scale_2x: '2x (సాధారణ నాణ్యత)',
            scale_4x: '4x (అత్యుత్తమ నాణ్యత)',
            cancel: 'రద్దు',
            export: 'ఎగుమతి',
            // TODO: Translate
            advanced_options: 'Advanced Options',
            pattern: 'Include background pattern',
            pattern_description: 'Add subtle grid pattern to background.',
            transparent: 'Transparent background',
            transparent_description: 'Remove background color from image.',
            large_svg_warning: 'Large diagram: SVG export may take a while.',
        },

        new_table_schema_dialog: {
            title: 'స్కీమాను ఎంచుకోండి',
            description:
                'ప్రస్తుతం బహుళ స్కీమాలు చూపబడుతున్నాయి. కొత్త పట్టిక కోసం ఒకటి ఎంచుకోండి.',
            cancel: 'రద్దు',
            confirm: 'కన్ఫర్మ్',
        },

        update_table_schema_dialog: {
            title: 'స్కీమా మార్చు',
            description: '{{tableName}} పట్టిక యొక్క స్కీమాను నవీకరించండి',
            cancel: 'రద్దు',
            confirm: 'మార్చు',
        },

        create_table_schema_dialog: {
            title: 'కొత్త స్కీమా సృష్టించండి',
            description:
                'ఇంకా ఏ స్కీమాలు లేవు. మీ పట్టికలను వ్యవస్థీకరించడానికి మీ మొదటి స్కీమాను సృష్టించండి.',
            create: 'సృష్టించు',
            cancel: 'రద్దు',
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
            one_to_one: 'ఒకటి_కీ_ఒకటి',
            one_to_many: 'ఒకటి_కీ_చాలా',
            many_to_one: 'చాలా_కీ_ఒకటి',
            many_to_many: 'చాలా_కీ_చాలా',
        },

        canvas_context_menu: {
            new_table: 'కొత్త పట్టిక',
            new_view: 'కొత్త వ్యూ',
            new_relationship: 'కొత్త సంబంధం',
            // TODO: Translate
            new_area: 'కొత్త ప్రాంతం',
            new_note: 'కొత్త నోట్',
        },

        table_node_context_menu: {
            edit_table: 'పట్టికను సవరించు',
            add_relationship: 'Add Relationship', // TODO: Translate
            move_to_area: 'ప్రాంతానికి తరలించు',
            no_area: 'ప్రాంతం లేదు',
        },

        canvas: {
            all_tables_hidden: 'అన్ని పట్టికలు దాచబడ్డాయి',
            show_all_tables: 'అన్ని చూపించు',
        },

        // TODO: Translate
        snap_to_grid_tooltip: 'Snap to Grid (Hold {{key}})',

        // TODO: Translate
        tool_tips: {
            double_click_to_edit: 'Double-click to edit',
        },

        language_select: {
            change_language: 'భాష మార్చు',
        },

        on: 'ఆన్',
        off: 'ఆఫ్',
    },
};

export const teMetadata: LanguageMetadata = {
    name: 'Telugu',
    nativeName: 'తెలుగు',
    code: 'te',
};
