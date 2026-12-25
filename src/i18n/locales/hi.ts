import type { LanguageMetadata, LanguageTranslation } from '../types';

export const hi: LanguageTranslation = {
    translation: {
        top_bar: {
            new_diagram: 'नया',
            browse: 'खोलें',
        },
        menu: {
            actions: {
                new: 'नया...',
                browse: 'सभी डेटाबेस...',
                save: 'सहेजें',
                import: 'डेटाबेस आयात करें',
                export_sql: 'SQL निर्यात करें',
                delete_diagram: 'हटाएँ',
            },
            edit: {
                edit: 'संपादित करें',
                undo: 'पूर्ववत करें',
                redo: 'पुनः करें',
                clear: 'साफ़ करें',
            },
            view: {
                view: 'देखें',
                show_cardinality: 'कार्डिनैलिटी दिखाएँ',
                show_field_attributes: 'फ़ील्ड विशेषताएँ दिखाएँ',
                zoom_on_scroll: 'स्क्रॉल पर ज़ूम',
                show_views: 'डेटाबेस व्यू',
                theme: 'थीम',
                // TODO: Translate
                show_minimap: 'Show Mini Map',
            },
            help: {
                help: 'मदद',
            },
        },

        delete_diagram_alert: {
            title: 'आरेख हटाएँ',
            description:
                'यह क्रिया पूर्ववत नहीं की जा सकती। यह आरेख स्थायी रूप से हटा दिया जाएगा।',
            cancel: 'रद्द करें',
            delete: 'हटाएँ',
        },

        clear_diagram_alert: {
            title: 'आरेख साफ़ करें',
            description:
                'यह क्रिया पूर्ववत नहीं की जा सकती। यह आरेख में सभी डेटा को स्थायी रूप से हटा देगी।',
            cancel: 'रद्द करें',
            clear: 'साफ़ करें',
        },

        reorder_diagram_alert: {
            title: 'आरेख स्वचालित व्यवस्थित करें',
            description:
                'यह क्रिया आरेख में सभी तालिकाओं को पुनः व्यवस्थित कर देगी। क्या आप जारी रखना चाहते हैं?',
            reorder: 'स्वचालित व्यवस्थित करें',
            cancel: 'रद्द करें',
        },

        copy_to_clipboard_toast: {
            unsupported: {
                title: 'कॉपी असफल',
                description: 'क्लिपबोर्ड समर्थित नहीं है',
            },
            failed: {
                title: 'कॉपी असफल',
                description: 'कुछ गलत हो गया। कृपया पुनः प्रयास करें।',
            },
        },

        theme: {
            system: 'सिस्टम',
            light: 'हल्का',
            dark: 'गहरा',
        },

        last_saved: 'अंतिम सहेजा गया',
        loading_diagram: 'आरेख लोड हो रहा है...',
        select_all: 'सभी को चुनें',
        clear: 'साफ़ करें',
        show_more: 'अधिक दिखाएँ',
        show_less: 'कम दिखाएँ',
        // TODO: Translate
        copy_to_clipboard: 'Copy to Clipboard',
        copied: 'Copied!',

        side_panel: {
            tables_section: {
                tables: 'तालिकाएँ',
                add_table: 'तालिका जोड़ें',
                add_view: 'व्यू जोड़ें',
                collapse: 'सभी को संक्षिप्त करें',
                all_hidden: 'सभी तालिकाएँ छिपी हुई हैं',
                show_all: 'सभी दिखाएं',

                table: {
                    fields: 'फ़ील्ड्स',
                    nullable: 'Nullable?',
                    primary_key: 'प्राथमिक कुंजी',
                    indexes: 'सूचकांक',
                    check_constraints: 'जाँच प्रतिबंध',
                    comments: 'टिप्पणियाँ',
                    no_comments: 'कोई टिप्पणी नहीं',
                    add_field: 'फ़ील्ड जोड़ें',
                    add_index: 'सूचकांक जोड़ें',
                    add_check: 'जाँच जोड़ें',
                    index_select_fields: 'फ़ील्ड्स चुनें',
                    no_types_found: 'कोई प्रकार नहीं मिला',
                    field_name: 'नाम',
                    field_type: 'प्रकार',
                    field_actions: {
                        title: 'फ़ील्ड विशेषताएँ',
                        unique: 'अद्वितीय',
                        auto_increment: 'ऑटो इंक्रीमेंट',
                        comments: 'टिप्पणियाँ',
                        no_comments: 'कोई टिप्पणी नहीं',
                        delete_field: 'फ़ील्ड हटाएँ',
                        // TODO: Translate
                        default_value: 'Default Value',
                        no_default: 'No default',
                        // TODO: Translate
                        character_length: 'Max Length',
                        precision: 'Precision',
                        scale: 'Scale',
                    },
                    index_actions: {
                        title: 'सूचकांक विशेषताएँ',
                        name: 'नाम',
                        unique: 'अद्वितीय',
                        index_type: 'इंडेक्स प्रकार',
                        delete_index: 'सूचकांक हटाएँ',
                    },
                    check_constraint_actions: {
                        expression: 'अभिव्यक्ति',
                        delete: 'प्रतिबंध हटाएं',
                    },
                    table_actions: {
                        change_schema: 'स्कीमा बदलें',
                        add_field: 'फ़ील्ड जोड़ें',
                        add_index: 'सूचकांक जोड़ें',
                        duplicate_table: 'Duplicate Table', // TODO: Translate
                        delete_table: 'तालिका हटाएँ',
                    },
                },
                empty_state: {
                    title: 'कोई तालिकाएँ नहीं',
                },
            },
            refs_section: {
                add_relationship: 'संबंध जोड़ें',
                relationships: 'संबंध',
                dependencies: 'निर्भरताएँ',
                relationship: {
                    cardinality: 'कार्डिनैलिटी',
                    delete_relationship: 'हटाएँ',
                    switch_tables: 'टेबल बदलें',
                },
                dependency: {
                    delete_dependency: 'हटाएँ',
                },
                empty_state: {
                    title: 'कोई संबंध नहीं',
                },
            },

            areas_section: {
                add_area: 'क्षेत्र जोड़ें',

                area: {
                    area_actions: {
                        delete_area: 'क्षेत्र हटाएं',
                    },
                },
                empty_state: {
                    title: 'कोई क्षेत्र नहीं',
                },
            },

            visuals_section: {
                tabs: {
                    areas: 'क्षेत्र',
                    notes: 'नोट्स',
                },
            },

            notes_section: {
                add_note: 'नोट जोड़ें',
                empty_state: {
                    title: 'कोई नोट नहीं',
                },
                note: {
                    empty_note: 'खाली नोट',
                    note_actions: {
                        edit_content: 'सामग्री संपादित करें',
                        delete_note: 'नोट हटाएं',
                    },
                },
            },

            custom_types_section: {
                custom_types: 'कस्टम प्रकार',
                new_type: 'नया प्रकार',
                empty_state: {
                    title: 'कोई कस्टम प्रकार नहीं',
                },
                custom_type: {
                    kind: 'प्रकार',
                    enum_values: 'Enum मान',
                    composite_fields: 'फ़ील्ड',
                    no_fields: 'कोई फ़ील्ड परिभाषित नहीं',
                    no_values: 'कोई enum मान परिभाषित नहीं',
                    field_name_placeholder: 'फ़ील्ड का नाम',
                    field_type_placeholder: 'प्रकार चुनें',
                    add_field: 'फ़ील्ड जोड़ें',
                    custom_type_actions: {
                        highlight_fields: 'फ़ील्ड हाइलाइट करें',
                        clear_field_highlight: 'हाइलाइट हटाएं',
                    },
                    delete_custom_type: 'प्रकार हटाएं',
                },
            },
        },

        toolbar: {
            zoom_in: 'ज़ूम इन',
            zoom_out: 'ज़ूम आउट',
            show_all: 'सभी दिखाएँ',
            undo: 'पूर्ववत करें',
            redo: 'पुनः करें',
            reorder_diagram: 'आरेख स्वचालित व्यवस्थित करें',
            custom_type_highlight_tooltip:
                'Highlighting "{{typeName}}" - Click to clear',
            highlight_overlapping_tables: 'ओवरलैपिंग तालिकाओं को हाइलाइट करें',
        },

        new_diagram_dialog: {
            database_selection: {
                title: 'आपका डेटाबेस क्या है?',
                description:
                    'प्रत्येक डेटाबेस की अपनी अनूठी विशेषताएँ और क्षमताएँ होती हैं।',
            },

            import_database: {
                title: 'अपना डेटाबेस आयात करें',
                database_edition: 'डेटाबेस संस्करण:',
                step_1: 'अपने डेटाबेस में यह स्क्रिप्ट चलाएँ:',
                step_2: 'यहाँ स्क्रिप्ट का परिणाम पेस्ट करें →',
                ssms_instructions: {
                    button_text: 'SSMS निर्देश',
                    title: 'निर्देश',
                    step_1: 'टूल्स > ऑप्शंस > क्वेरी परिणाम > SQL सर्वर पर जाएँ।',
                    step_2: 'यदि आप "ग्रिड में परिणाम" का उपयोग कर रहे हैं, तो Non-XML डेटा के लिए अधिकतम वर्ण प्राप्ति (9999999 पर सेट करें)।',
                },
                status: {
                    ready: 'आयात के लिए तैयार',
                    tables: 'टेबल: {{number}}',
                    columns: 'कॉलम: {{number}}',
                    relationships: 'संबंध: {{number}}',
                    views: 'व्यू: {{number}}',
                    warnings: 'चेतावनियाँ: {{number}}',
                },
                query_problem: {
                    cut_off:
                        'परिणाम अधूरा है: यह बीच में कट जाता है। कई डेटाबेस टूल लंबे मान छोटे कर देते हैं। वह सीमा बढ़ाएँ या परिणाम को फ़ाइल में सहेजें, फिर उसे पूरा पेस्ट करें।',
                    no_tables:
                        'परिणाम में कोई टेबल नहीं है। क्वेरी वही डेटाबेस पढ़ती है जिससे आप जुड़े हैं: अपनी टेबल वाला डेटाबेस चुनें और इसे फिर से चलाएँ।',
                    is_query:
                        'यह क्वेरी है, उसका परिणाम नहीं। इसे अपने डेटाबेस में चलाएँ, फिर जो मिले उसे पेस्ट करें।',
                    other_method:
                        'यह क्वेरी का परिणाम नहीं है। इसे आयात करने के लिए "{{method}}" चुनें।',
                    other_database:
                        'यह परिणाम {{found}} का है, लेकिन {{expected}} चुना हुआ है। यहाँ दिखाई गई क्वेरी {{expected}} में चलाएँ, या {{found}} के लिए नया आरेख बनाएँ।',
                    not_a_result:
                        'यह क्वेरी का परिणाम नहीं है। यहाँ दिखाई गई क्वेरी चलाएँ और जो कुछ मिले वह सब पेस्ट करें।',
                },
                other_script:
                    'यह {{found}} की स्क्रिप्ट लगती है, लेकिन {{expected}} चुना हुआ है, इसलिए इसके कुछ हिस्से गलत पढ़े जा सकते हैं। इसे आयात करने के लिए {{found}} का नया आरेख बनाएँ।',
                open_file: 'फ़ाइल खोलें',
                file_too_large:
                    'यह फ़ाइल {{max}} MB से बड़ी है। डेटाबेस को उसके डेटा के बिना निर्यात करें और वह फ़ाइल खोलें।',
                import_failed:
                    'आयात विफल रहा। स्क्रिप्ट जाँचें और फिर से प्रयास करें।',
            },
            select_tables: {
                title: 'आयात के लिए टेबल चुनें',
                limit: 'एक बार में अधिकतम {{max}} आयात किए जा सकते हैं।',
                search: 'नाम से खोजें',
                all_tables: 'सभी टेबल: {{number}}',
                all_views: 'सभी व्यू: {{number}}',
                selected: 'चुने गए: {{number}}',
                no_results: '"{{search}}" से कुछ मेल नहीं खाता।',
            },
            back: 'वापस',
            // TODO: Translate
            import_from_file: 'Import from File',
            empty_diagram: 'खाली डेटाबेस',
            import: 'आयात करें',
        },

        open_diagram_dialog: {
            title: 'डेटाबेस खोलें',
            description: 'नीचे दी गई सूची से एक आरेख चुनें।',
            table_columns: {
                name: 'नाम',
                last_modified: 'अंतिम संशोधन',
                tables_count: 'तालिकाएँ',
            },
            cancel: 'रद्द करें',
            open: 'खोलें',
            new_database: 'नया डेटाबेस',

            diagram_actions: {
                open: 'खोलें',
                duplicate: 'डुप्लिकेट',
                delete: 'हटाएं',
            },
        },

        create_relationship_dialog: {
            title: 'संबंध बनाएँ',
            primary_table: 'प्राथमिक तालिका',
            primary_field: 'प्राथमिक फ़ील्ड',
            referenced_table: 'संदर्भित तालिका',
            referenced_field: 'संदर्भित फ़ील्ड',
            primary_table_placeholder: 'तालिका चुनें',
            primary_field_placeholder: 'फ़ील्ड चुनें',
            referenced_table_placeholder: 'तालिका चुनें',
            referenced_field_placeholder: 'फ़ील्ड चुनें',
            no_tables_found: 'कोई तालिकाएँ नहीं मिलीं',
            no_fields_found: 'कोई फ़ील्ड्स नहीं मिलीं',
            create: 'बनाएँ',
            cancel: 'रद्द करें',
        },

        import_database_dialog: {
            title: 'वर्तमान आरेख में आयात करें',
        },

        export_image_dialog: {
            title: 'छवि निर्यात करें',
            description: 'निर्यात के लिए स्केल फ़ैक्टर चुनें:',
            scale_1x: '1x (निम्न गुणवत्ता)',
            scale_2x: '2x (सामान्य गुणवत्ता)',
            scale_4x: '4x (सर्वोत्तम गुणवत्ता)',
            cancel: 'रद्द करें',
            export: 'निर्यात करें',
            // TODO: Translate
            advanced_options: 'Advanced Options',
            pattern: 'Include background pattern',
            pattern_description: 'Add subtle grid pattern to background.',
            transparent: 'Transparent background',
            transparent_description: 'Remove background color from image.',
            large_svg_warning: 'Large diagram: SVG export may take a while.',
        },

        new_table_schema_dialog: {
            title: 'स्कीमा चुनें',
            description:
                'वर्तमान में कई स्कीमा प्रदर्शित हैं। नई तालिका के लिए एक चुनें।',
            cancel: 'रद्द करें',
            confirm: 'पुष्टि करें',
        },

        update_table_schema_dialog: {
            title: 'स्कीमा बदलें',
            description: 'तालिका "{{tableName}}" का स्कीमा अपडेट करें',
            cancel: 'रद्द करें',
            confirm: 'बदलें',
        },

        create_table_schema_dialog: {
            title: 'नया स्कीमा बनाएं',
            description:
                'अभी तक कोई स्कीमा मौजूद नहीं है। अपनी तालिकाओं को व्यवस्थित करने के लिए अपना पहला स्कीमा बनाएं।',
            create: 'बनाएं',
            cancel: 'रद्द करें',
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
            one_to_one: 'एक से एक',
            one_to_many: 'एक से कई',
            many_to_one: 'कई से एक',
            many_to_many: 'कई से कई',
        },

        canvas_context_menu: {
            new_table: 'नई तालिका',
            new_view: 'नया व्यू',
            new_relationship: 'नया संबंध',
            // TODO: Translate
            new_area: 'नया क्षेत्र',
            new_note: 'नया नोट',
        },

        table_node_context_menu: {
            edit_table: 'तालिका संपादित करें',
            add_relationship: 'Add Relationship', // TODO: Translate
            move_to_area: 'क्षेत्र में ले जाएं',
            no_area: 'कोई क्षेत्र नहीं',
        },

        canvas: {
            all_tables_hidden: 'सभी तालिकाएँ छिपी हुई हैं',
            show_all_tables: 'सभी दिखाएं',
        },

        // TODO: Add translations
        snap_to_grid_tooltip: 'Snap to Grid (Hold {{key}})',

        tool_tips: {
            double_click_to_edit: 'संपादित करने के लिए डबल-क्लिक करें',
        },

        language_select: {
            change_language: 'भाषा बदलें',
        },

        on: 'चालू',
        off: 'बंद',
    },
};

export const hiMetadata: LanguageMetadata = {
    name: 'Hindi',
    nativeName: 'हिन्दी',
    code: 'hi',
};
