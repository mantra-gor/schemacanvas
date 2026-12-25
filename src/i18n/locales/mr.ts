import type { LanguageMetadata, LanguageTranslation } from '../types';

export const mr: LanguageTranslation = {
    translation: {
        top_bar: {
            new_diagram: 'नवीन',
            browse: 'उघडा',
        },
        menu: {
            actions: {
                new: 'नवीन...',
                browse: 'सर्व डेटाबेस...',
                save: 'जतन करा',
                import: 'डेटाबेस इम्पोर्ट करा',
                export_sql: 'SQL एक्स्पोर्ट करा',
                delete_diagram: 'हटवा',
            },
            edit: {
                edit: 'संपादन करा',
                undo: 'पूर्ववत करा',
                redo: 'पुन्हा करा',
                clear: 'साफ करा',
            },
            view: {
                view: 'दृश्य',
                show_cardinality: 'कार्डिनॅलिटी दाखवा',
                show_field_attributes: 'फील्ड गुणधर्म दाखवा',
                zoom_on_scroll: 'स्क्रोलवर झूम करा',
                show_views: 'डेटाबेस व्ह्यूज',
                theme: 'थीम',
                // TODO: Translate
                show_minimap: 'Show Mini Map',
            },
            help: {
                help: 'मदत',
            },
        },

        delete_diagram_alert: {
            title: 'आरेख हटवा',
            description:
                'ही क्रिया पूर्ववत केली जाऊ शकत नाही. हे आरेख कायमचे हटवेल.',
            cancel: 'रद्द करा',
            delete: 'हटवा',
        },

        clear_diagram_alert: {
            title: 'आरेख साफ करा',
            description:
                'ही क्रिया पूर्ववत केली जाऊ शकत नाही. हे आरेखातील सर्व डेटा कायमचे हटवेल.',
            cancel: 'रद्द करा',
            clear: 'साफ करा',
        },

        reorder_diagram_alert: {
            title: 'आरेख स्वयंचलित व्यवस्थित करा',
            description:
                'ही क्रिया आरेखातील सर्व टेबल्सची पुनर्रचना करेल. तुम्हाला पुढे जायचे आहे का?',
            reorder: 'स्वयंचलित व्यवस्थित करा',
            cancel: 'रद्द करा',
        },

        copy_to_clipboard_toast: {
            unsupported: {
                title: 'कॉपी अयशस्वी',
                description: 'क्लिपबोर्ड समर्थित नाही',
            },
            failed: {
                title: 'कॉपी अयशस्वी',
                description: 'काहीतरी चूक झाली. कृपया पुन्हा प्रयत्न करा.',
            },
        },

        theme: {
            system: 'सिस्टम',
            light: 'लाईट',
            dark: 'डार्क',
        },

        last_saved: 'शेवटचे जतन केले',
        loading_diagram: 'आरेख लोड करत आहे...',
        select_all: 'सर्व निवडा',
        clear: 'साफ करा',
        show_more: 'अधिक दाखवा',
        show_less: 'कमी दाखवा',
        // TODO: Add translations
        copy_to_clipboard: 'Copy to Clipboard',
        // TODO: Add translations
        copied: 'Copied!',

        side_panel: {
            tables_section: {
                tables: 'टेबल्स',
                add_table: 'टेबल जोडा',
                add_view: 'व्ह्यू जोडा',
                collapse: 'सर्व संकुचित करा',
                all_hidden: 'सर्व टेबल्स लपवलेले आहेत',
                show_all: 'सर्व दाखवा',

                table: {
                    fields: 'फील्ड्स',
                    nullable: 'नल करण्यायोग्य?',
                    primary_key: 'प्राथमिक की',
                    indexes: 'सूचकांक',
                    check_constraints: 'तपासणी निर्बंध',
                    comments: 'टिप्पण्या',
                    no_comments: 'कोणत्याही टिप्पणी नाहीत',
                    add_field: 'फील्ड जोडा',
                    add_index: 'सूचकांक जोडा',
                    add_check: 'तपासणी जोडा',
                    index_select_fields: 'फील्ड निवडा',
                    no_types_found: 'कोणतेही प्रकार सापडले नाहीत',
                    field_name: 'नाव',
                    field_type: 'प्रकार',
                    field_actions: {
                        title: 'फील्ड गुणधर्म',
                        unique: 'युनिक',
                        auto_increment: 'ऑटो इंक्रिमेंट',
                        comments: 'टिप्पण्या',
                        no_comments: 'कोणत्याही टिप्पणी नाहीत',
                        delete_field: 'फील्ड हटवा',
                        // TODO: Translate
                        default_value: 'Default Value',
                        no_default: 'No default',
                        // TODO: Translate
                        character_length: 'Max Length',
                        precision: 'अचूकता',
                        scale: 'प्रमाण',
                    },
                    index_actions: {
                        title: 'इंडेक्स गुणधर्म',
                        name: 'नाव',
                        unique: 'युनिक',
                        index_type: 'इंडेक्स प्रकार',
                        delete_index: 'इंडेक्स हटवा',
                    },
                    check_constraint_actions: {
                        expression: 'अभिव्यक्ती',
                        delete: 'निर्बंध हटवा',
                    },
                    table_actions: {
                        change_schema: 'स्कीमा बदला',
                        add_field: 'फील्ड जोडा',
                        add_index: 'इंडेक्स जोडा',
                        delete_table: 'टेबल हटवा',
                        // TODO: Add translations
                        duplicate_table: 'Duplicate Table',
                    },
                },
                empty_state: {
                    title: 'कोणतेही टेबल नाहीत',
                },
            },
            refs_section: {
                add_relationship: 'रिलेशनशिप जोडा',
                relationships: 'रिलेशनशिप',
                dependencies: 'डिपेंडेन्सि',
                relationship: {
                    cardinality: 'कार्डिनॅलिटी',
                    delete_relationship: 'हटवा',
                    switch_tables: 'टेबल बदला',
                },
                dependency: {
                    delete_dependency: 'हटवा',
                },
                empty_state: {
                    title: 'कोणतेही रिलेशनशिप नाहीत',
                },
            },

            areas_section: {
                add_area: 'क्षेत्र जोडा',

                area: {
                    area_actions: {
                        delete_area: 'क्षेत्र हटवा',
                    },
                },
                empty_state: {
                    title: 'क्षेत्रे नाहीत',
                },
            },

            visuals_section: {
                tabs: {
                    areas: 'क्षेत्रे',
                    notes: 'नोट्स',
                },
            },

            notes_section: {
                add_note: 'नोट जोडा',
                empty_state: {
                    title: 'नोट्स नाहीत',
                },
                note: {
                    empty_note: 'रिकामी नोट',
                    note_actions: {
                        edit_content: 'सामग्री संपादित करा',
                        delete_note: 'नोट हटवा',
                    },
                },
            },

            custom_types_section: {
                custom_types: 'कस्टम प्रकार',
                new_type: 'नवीन प्रकार',
                empty_state: {
                    title: 'कस्टम प्रकार नाहीत',
                },
                custom_type: {
                    kind: 'प्रकार',
                    enum_values: 'Enum मूल्ये',
                    composite_fields: 'फील्ड्स',
                    no_fields: 'कोणतेही फील्ड परिभाषित नाहीत',
                    no_values: 'कोणतीही enum मूल्ये परिभाषित नाहीत',
                    field_name_placeholder: 'फील्डचे नाव',
                    field_type_placeholder: 'प्रकार निवडा',
                    add_field: 'फील्ड जोडा',
                    custom_type_actions: {
                        highlight_fields: 'फील्ड्स हायलाइट करा',
                        clear_field_highlight: 'हायलाइट काढा',
                    },
                    delete_custom_type: 'प्रकार हटवा',
                },
            },
        },

        toolbar: {
            zoom_in: 'झूम इन',
            zoom_out: 'झूम आउट',
            show_all: 'सर्व दाखवा',
            undo: 'पूर्ववत करा',
            redo: 'पुन्हा करा',
            reorder_diagram: 'आरेख स्वयंचलित व्यवस्थित करा',
            custom_type_highlight_tooltip:
                'Highlighting "{{typeName}}" - Click to clear',
            highlight_overlapping_tables: 'ओव्हरलॅपिंग टेबल्स हायलाइट करा',
        },

        new_diagram_dialog: {
            database_selection: {
                title: 'तुमचा डेटाबेस कोणता आहे?',
                description:
                    'प्रत्येक डेटाबेसचे स्वतःचे युनिक वैशिष्ट्ये आणि क्षमता आहेत.',
            },

            import_database: {
                title: 'तुमचा डेटाबेस आयात करा',
                database_edition: 'डेटाबेस संस्करण:',
                step_1: 'तुमच्या डेटाबेसमध्ये हा स्क्रिप्ट चालवा:',
                step_2: 'स्क्रिप्टचा परिणाम येथे पेस्ट करा →',
                ssms_instructions: {
                    button_text: 'SSMS सूचना',
                    title: 'सूचना',
                    step_1: 'टूल्स > पर्याय > क्वेरी परिणाम > SQL सर्व्हर वर जा.',
                    step_2: 'जर तुम्ही "ग्रिडला परिणाम" वापरत असाल, तर नॉन-XML डेटासाठी जास्तीत जास्त वर्ण पुनर्प्राप्ती बदला (9999999 वर सेट करा).',
                },
                status: {
                    ready: 'आयातीसाठी तयार',
                    tables: 'टेबल: {{number}}',
                    columns: 'कॉलम: {{number}}',
                    relationships: 'रिलेशनशिप: {{number}}',
                    views: 'व्ह्यूज: {{number}}',
                    warnings: 'इशारे: {{number}}',
                },
                query_problem: {
                    cut_off:
                        'निकाल अपूर्ण आहे: तो मध्येच तुटतो. अनेक डेटाबेस साधने लांब मूल्ये लहान करतात. ती मर्यादा वाढवा किंवा निकाल फाइलमध्ये जतन करा, मग तो पूर्ण पेस्ट करा.',
                    no_tables:
                        'निकालात एकही टेबल नाही. क्वेरी तुम्ही जोडलेला डेटाबेस वाचते: तुमची टेबल असलेला डेटाबेस निवडा आणि ती पुन्हा चालवा.',
                    is_query:
                        'ही क्वेरी आहे, तिचा निकाल नाही. ती तुमच्या डेटाबेसमध्ये चालवा, मग जे मिळेल ते पेस्ट करा.',
                    other_method:
                        'हा क्वेरीचा निकाल नाही. आयात करण्यासाठी "{{method}}" निवडा.',
                    other_database:
                        'हा निकाल {{found}} चा आहे, पण {{expected}} निवडलेले आहे. येथे दाखवलेली क्वेरी {{expected}} मध्ये चालवा, किंवा {{found}} साठी नवीन आरेख तयार करा.',
                    not_a_result:
                        'हा क्वेरीचा निकाल नाही. येथे दाखवलेली क्वेरी चालवा आणि जे मिळेल ते सर्व पेस्ट करा.',
                },
                other_script:
                    'ही {{found}} साठीची स्क्रिप्ट दिसते, पण {{expected}} निवडलेले आहे, त्यामुळे तिचे काही भाग चुकीचे वाचले जाऊ शकतात. ती आयात करण्यासाठी {{found}} साठी नवीन आरेख तयार करा.',
                open_file: 'फाइल उघडा',
                file_too_large:
                    'ही फाइल {{max}} MB पेक्षा मोठी आहे. डेटाशिवाय डेटाबेस निर्यात करा आणि ती फाइल उघडा.',
                import_failed:
                    'आयात अयशस्वी झाली. स्क्रिप्ट तपासा आणि पुन्हा प्रयत्न करा.',
            },
            select_tables: {
                title: 'आयात करायची टेबल निवडा',
                limit: 'एका वेळी जास्तीत जास्त {{max}} आयात करता येतात.',
                search: 'नावाने शोधा',
                all_tables: 'सर्व टेबल: {{number}}',
                all_views: 'सर्व व्ह्यूज: {{number}}',
                selected: 'निवडलेले: {{number}}',
                no_results: '"{{search}}" शी काहीही जुळत नाही.',
            },
            // TODO: Add translations
            import_from_file: 'Import from File',
            back: 'मागे',
            empty_diagram: 'रिक्त डेटाबेस',
            import: 'आयात करा',
        },

        open_diagram_dialog: {
            title: 'डेटाबेस उघडा',
            description: 'खालील यादीतून उघडण्यासाठी एक आरेख निवडा.',
            table_columns: {
                name: 'नाव',
                last_modified: 'शेवटचे बदलले',
                tables_count: 'टेबल्स',
            },
            cancel: 'रद्द करा',
            open: 'उघडा',
            new_database: 'नवीन डेटाबेस',

            diagram_actions: {
                open: 'उघडा',
                duplicate: 'डुप्लिकेट',
                delete: 'हटवा',
            },
        },

        create_relationship_dialog: {
            title: 'रिलेशनशिप तयार करा',
            primary_table: 'प्राथमिक टेबल',
            primary_field: 'रेफरन्स फील्ड',
            referenced_table: 'रेफरन्स टेबल',
            referenced_field: 'रेफरन्स फील्ड',
            primary_table_placeholder: 'टेबल निवडा',
            primary_field_placeholder: 'फील्ड निवडा',
            referenced_table_placeholder: 'टेबल निवडा',
            referenced_field_placeholder: 'फील्ड निवडा',
            no_tables_found: 'कोणतेही टेबल सापडले नाहीत',
            no_fields_found: 'कोणतेही फील्ड सापडले नाहीत',
            create: 'तयार करा',
            cancel: 'रद्द करा',
        },

        import_database_dialog: {
            title: 'सध्याच्या आरेखात आयात करा',
        },

        export_image_dialog: {
            title: 'इमेज निर्यात करा',
            description: 'एक्स्पोर्ट करण्यासाठी स्केल फॅक्टर निवडा:',
            scale_1x: '1x (कमी गुणवत्ता)',
            scale_2x: '2x (सामान्य गुणवत्ता)',
            scale_4x: '4x (सर्वोत्तम गुणवत्ता)',
            cancel: 'रद्द करा',
            export: 'निर्यात करा',
            // TODO: Translate
            advanced_options: 'Advanced Options',
            pattern: 'Include background pattern',
            pattern_description: 'Add subtle grid pattern to background.',
            transparent: 'Transparent background',
            transparent_description: 'Remove background color from image.',
            large_svg_warning: 'Large diagram: SVG export may take a while.',
        },

        new_table_schema_dialog: {
            title: 'स्कीमा निवडा',
            description:
                'सध्या एकाधिक स्कीमा प्रदर्शित आहेत. नवीन टेबलसाठी एक निवडा.',
            cancel: 'रद्द करा',
            confirm: 'पुष्टी करा',
        },

        update_table_schema_dialog: {
            title: 'स्कीमा बदला',
            description: 'टेबल "{{tableName}}" स्कीमा अपडेट करा',
            cancel: 'रद्द करा',
            confirm: 'बदला',
        },

        create_table_schema_dialog: {
            title: 'नवीन स्कीमा तयार करा',
            description:
                'अजून कोणतीही स्कीमा अस्तित्वात नाही. आपल्या टेबल्स व्यवस्थित करण्यासाठी आपली पहिली स्कीमा तयार करा.',
            create: 'तयार करा',
            cancel: 'रद्द करा',
        },

        // TODO: Add translations
        // TO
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
            one_to_one: 'एक ते एक',
            one_to_many: 'एक ते अनेक',
            many_to_one: 'अनेक ते एक',
            many_to_many: 'अनेक ते अनेक',
        },

        canvas_context_menu: {
            new_table: 'नवीन टेबल',
            new_view: 'नवीन व्ह्यू',
            new_relationship: 'नवीन रिलेशनशिप',
            // TODO: Translate
            new_area: 'नवीन क्षेत्र',
            new_note: 'नवीन टीप',
        },

        table_node_context_menu: {
            edit_table: 'टेबल संपादित करा', // TODO: Translate
            add_relationship: 'Add Relationship', // TODO: Translate
            move_to_area: 'क्षेत्रात हलवा',
            no_area: 'क्षेत्र नाही',
        },

        canvas: {
            all_tables_hidden: 'सर्व टेबल्स लपवलेले आहेत',
            show_all_tables: 'सर्व दाखवा',
        },

        // TODO: Add translations
        snap_to_grid_tooltip: 'Snap to Grid (Hold {{key}})',

        // TODO: Add translations
        tool_tips: {
            double_click_to_edit: 'Double-click to edit',
        },

        language_select: {
            change_language: 'भाषा बदला',
        },

        on: 'चालू',
        off: 'बंद',
    },
};

export const mrMetadata: LanguageMetadata = {
    name: 'Marathi',
    nativeName: 'मराठी',
    code: 'mr',
};
