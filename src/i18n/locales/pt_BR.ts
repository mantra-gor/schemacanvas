import type { LanguageMetadata, LanguageTranslation } from '../types';

export const pt_BR: LanguageTranslation = {
    translation: {
        top_bar: {
            new_diagram: 'Novo',
            browse: 'Abrir',
        },
        menu: {
            actions: {
                new: 'Novo...',
                browse: 'Todos os bancos de dados...',
                save: 'Salvar',
                import: 'Importar Banco de Dados',
                export_sql: 'Exportar SQL',
                delete_diagram: 'Excluir',
            },
            edit: {
                edit: 'Editar',
                undo: 'Desfazer',
                redo: 'Refazer',
                clear: 'Limpar',
            },
            view: {
                view: 'Visualizar',
                show_cardinality: 'Mostrar Cardinalidade',
                show_field_attributes: 'Mostrar Atributos de Campo',
                zoom_on_scroll: 'Zoom ao Rolar',
                show_views: 'Visualizações do Banco de Dados',
                theme: 'Tema',
                // TODO: Translate
                show_minimap: 'Show Mini Map',
            },
            help: {
                help: 'Ajuda',
            },
        },

        delete_diagram_alert: {
            title: 'Excluir Diagrama',
            description:
                'Esta ação não pode ser desfeita. Isso excluirá permanentemente o diagrama.',
            cancel: 'Cancelar',
            delete: 'Excluir',
        },

        clear_diagram_alert: {
            title: 'Limpar Diagrama',
            description:
                'Esta ação não pode ser desfeita. Isso excluirá permanentemente todos os dados do diagrama.',
            cancel: 'Cancelar',
            clear: 'Limpar',
        },

        reorder_diagram_alert: {
            title: 'Organizar Diagrama Automaticamente',
            description:
                'Esta ação reorganizará todas as tabelas no diagrama. Deseja continuar?',
            reorder: 'Organizar Automaticamente',
            cancel: 'Cancelar',
        },

        copy_to_clipboard_toast: {
            unsupported: {
                title: 'Falha na cópia',
                description: 'Área de transferência não suportada',
            },
            failed: {
                title: 'Falha na cópia',
                description: 'Algo deu errado. Por favor, tente novamente.',
            },
        },

        theme: {
            system: 'Sistema',
            light: 'Claro',
            dark: 'Escuro',
        },

        last_saved: 'Última vez salvo',
        loading_diagram: 'Carregando diagrama...',
        select_all: 'Selecionar Todos',
        clear: 'Limpar',
        show_more: 'Mostrar Mais',
        show_less: 'Mostrar Menos',
        copy_to_clipboard: 'Copiar para a Área de Transferência',
        copied: 'Copiado!',

        side_panel: {
            tables_section: {
                tables: 'Tabelas',
                add_table: 'Adicionar Tabela',
                add_view: 'Adicionar Visualização',
                collapse: 'Colapsar Todas',
                all_hidden: 'Todas as tabelas estão ocultas',
                show_all: 'Mostrar tudo',

                table: {
                    fields: 'Campos',
                    nullable: 'Permite Nulo?',
                    primary_key: 'Chave Primária',
                    indexes: 'Índices',
                    check_constraints: 'Restrições de verificação',
                    comments: 'Comentários',
                    no_comments: 'Sem comentários',
                    add_field: 'Adicionar Campo',
                    add_index: 'Adicionar Índice',
                    add_check: 'Adicionar verificação',
                    index_select_fields: 'Selecionar campos',
                    no_types_found: 'Nenhum tipo encontrado',
                    field_name: 'Nome',
                    field_type: 'Tipo',
                    field_actions: {
                        title: 'Atributos do Campo',
                        unique: 'Único',
                        auto_increment: 'Incremento Automático',
                        comments: 'Comentários',
                        no_comments: 'Sem comentários',
                        delete_field: 'Excluir Campo',
                        // TODO: Translate
                        default_value: 'Default Value',
                        no_default: 'No default',
                        // TODO: Translate
                        character_length: 'Max Length',
                        precision: 'Precisão',
                        scale: 'Escala',
                    },
                    index_actions: {
                        title: 'Atributos do Índice',
                        name: 'Nome',
                        unique: 'Único',
                        index_type: 'Tipo de Índice',
                        delete_index: 'Excluir Índice',
                    },
                    check_constraint_actions: {
                        expression: 'Expressão',
                        delete: 'Excluir restrição',
                    },
                    table_actions: {
                        change_schema: 'Alterar Esquema',
                        add_field: 'Adicionar Campo',
                        add_index: 'Adicionar Índice',
                        duplicate_table: 'Duplicate Table', // TODO: Translate
                        delete_table: 'Excluir Tabela',
                    },
                },
                empty_state: {
                    title: 'Sem tabelas',
                },
            },
            refs_section: {
                add_relationship: 'Adicionar Relacionamento',
                relationships: 'Relacionamentos',
                dependencies: 'Dependências',
                relationship: {
                    cardinality: 'Cardinalidade',
                    delete_relationship: 'Excluir',
                    switch_tables: 'Trocar Tabelas',
                },
                dependency: {
                    delete_dependency: 'Excluir',
                },
                empty_state: {
                    title: 'Sem relacionamentos',
                },
            },

            areas_section: {
                add_area: 'Adicionar Área',

                area: {
                    area_actions: {
                        delete_area: 'Excluir Área',
                    },
                },
                empty_state: {
                    title: 'Sem áreas',
                },
            },

            visuals_section: {
                tabs: {
                    areas: 'Áreas',
                    notes: 'Notas',
                },
            },

            notes_section: {
                add_note: 'Adicionar Nota',
                empty_state: {
                    title: 'Sem Notas',
                },
                note: {
                    empty_note: 'Nota vazia',
                    note_actions: {
                        edit_content: 'Editar Conteúdo',
                        delete_note: 'Excluir Nota',
                    },
                },
            },

            custom_types_section: {
                custom_types: 'Tipos Personalizados',
                new_type: 'Novo Tipo',
                empty_state: {
                    title: 'Sem tipos personalizados',
                },
                custom_type: {
                    kind: 'Tipo',
                    enum_values: 'Valores Enum',
                    composite_fields: 'Campos',
                    no_fields: 'Nenhum campo definido',
                    no_values: 'Nenhum valor de enum definido',
                    field_name_placeholder: 'Nome do campo',
                    field_type_placeholder: 'Selecionar tipo',
                    add_field: 'Adicionar Campo',
                    custom_type_actions: {
                        highlight_fields: 'Destacar Campos',
                        clear_field_highlight: 'Remover Destaque',
                    },
                    delete_custom_type: 'Excluir Tipo',
                },
            },
        },

        toolbar: {
            zoom_in: 'Aumentar Zoom',
            zoom_out: 'Diminuir Zoom',
            show_all: 'Mostrar Tudo',
            undo: 'Desfazer',
            redo: 'Refazer',
            reorder_diagram: 'Organizar Diagrama Automaticamente',
            custom_type_highlight_tooltip:
                'Highlighting "{{typeName}}" - Click to clear',
            highlight_overlapping_tables: 'Destacar Tabelas Sobrepostas',
        },

        new_diagram_dialog: {
            database_selection: {
                title: 'Qual é o seu Banco de Dados?',
                description:
                    'Cada banco de dados possui recursos e capacidades únicas.',
            },

            import_database: {
                title: 'Importe seu Banco de Dados',
                database_edition: 'Edição do Banco de Dados:',
                step_1: 'Execute este script no seu banco de dados:',
                step_2: 'Cole o resultado do script aqui →',
                ssms_instructions: {
                    button_text: 'Instruções do SSMS',
                    title: 'Instruções',
                    step_1: 'Vá para Ferramentas > Opções > Resultados da Consulta > SQL Server.',
                    step_2: 'Se estiver usando "Resultados para Grade," altere o Máximo de Caracteres para Dados Não-XML (definido para 9999999).',
                },
                status: {
                    ready: 'Pronto para importar',
                    tables: 'Tabelas: {{number}}',
                    columns: 'Colunas: {{number}}',
                    relationships: 'Relacionamentos: {{number}}',
                    views: 'Visualizações: {{number}}',
                    warnings: 'Avisos: {{number}}',
                },
                query_problem: {
                    cut_off:
                        'O resultado não está completo: ele é interrompido no meio. Muitas ferramentas de banco de dados encurtam valores longos. Aumente esse limite ou salve o resultado em um arquivo e depois cole tudo.',
                    no_tables:
                        'O resultado não contém tabelas. A consulta lê o banco de dados ao qual você está conectado: selecione o que tem suas tabelas e execute-a novamente.',
                    is_query:
                        'Esta é a consulta, não o resultado dela. Execute-a no seu banco de dados e depois cole o que ela retornar.',
                    other_method:
                        'Este não é o resultado da consulta. Escolha "{{method}}" para importá-lo.',
                    other_database:
                        'Este resultado vem de {{found}}, mas {{expected}} está selecionado. Execute no {{expected}} a consulta mostrada aqui ou crie um novo diagrama para {{found}}.',
                    not_a_result:
                        'Este não é o resultado da consulta. Execute a consulta mostrada aqui e cole tudo o que ela retornar.',
                },
                other_script:
                    'Isto parece um script para {{found}}, mas {{expected}} está selecionado, então partes dele podem ser lidas de forma errada. Crie um novo diagrama para {{found}} para importá-lo.',
                open_file: 'Abrir arquivo',
                file_too_large:
                    'Este arquivo tem mais de {{max}} MB. Exporte o banco de dados sem os dados e abra esse arquivo.',
                import_failed:
                    'A importação falhou. Verifique o script e tente novamente.',
            },
            select_tables: {
                title: 'Selecione as tabelas para importar',
                limit: 'No máximo {{max}} podem ser importadas de uma vez.',
                search: 'Buscar por nome',
                all_tables: 'Todas as tabelas: {{number}}',
                all_views: 'Todas as visualizações: {{number}}',
                selected: 'Selecionado: {{number}}',
                no_results: 'Nada corresponde a "{{search}}".',
            },
            back: 'Voltar',
            // TODO: Translate
            import_from_file: 'Import from File',
            empty_diagram: 'Banco de dados vazio',
            import: 'Importar',
        },

        open_diagram_dialog: {
            title: 'Abrir Banco de Dados',
            description: 'Selecione um diagrama para abrir da lista abaixo.',
            table_columns: {
                name: 'Nome',
                last_modified: 'Última Modificação',
                tables_count: 'Tabelas',
            },
            cancel: 'Cancelar',
            open: 'Abrir',
            new_database: 'Novo Banco de Dados',

            diagram_actions: {
                open: 'Abrir',
                duplicate: 'Duplicar',
                delete: 'Excluir',
            },
        },

        create_relationship_dialog: {
            title: 'Criar Relacionamento',
            primary_table: 'Tabela Primária',
            primary_field: 'Campo Primário',
            referenced_table: 'Tabela Referenciada',
            referenced_field: 'Campo Referenciado',
            primary_table_placeholder: 'Selecionar tabela',
            primary_field_placeholder: 'Selecionar campo',
            referenced_table_placeholder: 'Selecionar tabela',
            referenced_field_placeholder: 'Selecionar campo',
            no_tables_found: 'Nenhuma tabela encontrada',
            no_fields_found: 'Nenhum campo encontrado',
            create: 'Criar',
            cancel: 'Cancelar',
        },

        import_database_dialog: {
            title: 'Importar para o Diagrama Atual',
        },

        export_image_dialog: {
            title: 'Exportar Imagem',
            description: 'Escolha o fator de escala para exportação:',
            scale_1x: '1x (Baixa Qualidade)',
            scale_2x: '2x (Qualidade Normal)',
            scale_4x: '4x (Melhor Qualidade)',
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
            title: 'Selecionar Esquema',
            description:
                'Múltiplos esquemas estão sendo exibidos. Selecione um para a nova tabela.',
            cancel: 'Cancelar',
            confirm: 'Confirmar',
        },

        update_table_schema_dialog: {
            title: 'Alterar Esquema',
            description: 'Atualizar o esquema da tabela "{{tableName}}"',
            cancel: 'Cancelar',
            confirm: 'Alterar',
        },

        create_table_schema_dialog: {
            title: 'Criar Novo Esquema',
            description:
                'Ainda não existem esquemas. Crie seu primeiro esquema para organizar suas tabelas.',
            create: 'Criar',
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
            one_to_one: 'Um para Um',
            one_to_many: 'Um para Muitos',
            many_to_one: 'Muitos para Um',
            many_to_many: 'Muitos para Muitos',
        },

        canvas_context_menu: {
            new_table: 'Nova Tabela',
            new_view: 'Nova Visualização',
            new_relationship: 'Novo Relacionamento',
            new_area: 'Nova Área',
            new_note: 'Nova Nota',
        },

        table_node_context_menu: {
            edit_table: 'Editar Tabela',
            add_relationship: 'Add Relationship', // TODO: Translate
            move_to_area: 'Mover para Área',
            no_area: 'Sem Área',
        },

        canvas: {
            all_tables_hidden: 'Todas as tabelas estão ocultas',
            show_all_tables: 'Mostrar tudo',
        },

        // TODO: Add translations
        snap_to_grid_tooltip: 'Snap to Grid (Hold {{key}})',

        tool_tips: {
            double_click_to_edit: 'Duplo clique para editar',
        },

        language_select: {
            change_language: 'Idioma',
        },

        on: 'Ligado',
        off: 'Desligado',
    },
};

export const pt_BRMetadata: LanguageMetadata = {
    name: 'Portuguese',
    nativeName: 'Português',
    code: 'pt_BR',
};
