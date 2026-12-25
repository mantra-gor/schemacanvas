USE [Shop]
GO
/****** Object:  Schema [sales]    Script Date: 3/3/2024 10:11:12 AM ******/
CREATE SCHEMA [sales]
GO
CREATE TYPE [dbo].[Flag] FROM [bit] NOT NULL
GO
/****** Object:  Table [dbo].[Customers]    Script Date: 3/3/2024 10:11:12 AM ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[Customers](
	[Id] [int] IDENTITY(1,1) NOT NULL,
	[Email] [nvarchar](256) NOT NULL,
	[Full Name] [nvarchar](max) NULL,
	[Balance] [decimal](18, 2) NOT NULL,
	[RowVersion] [timestamp] NOT NULL,
	[Active] [dbo].[Flag] NOT NULL,
	[CreatedAt] [datetime2](7) NOT NULL,
	[Total]  AS ([Balance]*(2)) PERSISTED,
	[Guid] [uniqueidentifier] ROWGUIDCOL  NOT NULL,
 CONSTRAINT [PK_Customers] PRIMARY KEY CLUSTERED 
(
	[Id] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY],
 CONSTRAINT [UQ_Customers_Email] UNIQUE NONCLUSTERED 
(
	[Email] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF) ON [PRIMARY]
) ON [PRIMARY] TEXTIMAGE_ON [PRIMARY]
GO
CREATE TABLE [sales].[Orders](
	[OrderNo] [bigint] NOT NULL,
	[Tenant] [char](4) NOT NULL,
	[CustomerId] [int] NULL,
	[Paid] [money] NULL,
	[Photo] [varbinary](max) NULL,
 CONSTRAINT [PK_Orders] PRIMARY KEY CLUSTERED 
(
	[OrderNo] ASC,
	[Tenant] ASC
)WITH (PAD_INDEX = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
CREATE NONCLUSTERED INDEX [IX_Orders_Customer] ON [sales].[Orders]
(
	[CustomerId] ASC
)
INCLUDE([Paid]) WITH (PAD_INDEX = OFF) ON [PRIMARY]
GO
ALTER TABLE [dbo].[Customers] ADD  CONSTRAINT [DF_Customers_Balance]  DEFAULT ((0)) FOR [Balance]
GO
ALTER TABLE [dbo].[Customers] ADD  DEFAULT (getdate()) FOR [CreatedAt]
GO
ALTER TABLE [dbo].[Customers] ADD  DEFAULT (newid()) FOR [Guid]
GO
ALTER TABLE [sales].[Orders]  WITH CHECK ADD  CONSTRAINT [FK_Orders_Customers] FOREIGN KEY([CustomerId])
REFERENCES [dbo].[Customers] ([Id])
ON DELETE SET NULL
GO
ALTER TABLE [sales].[Orders] CHECK CONSTRAINT [FK_Orders_Customers]
GO
ALTER TABLE [dbo].[Customers]  WITH CHECK ADD  CONSTRAINT [CK_Balance] CHECK  (([Balance]>=(0)))
GO
ALTER TABLE [dbo].[Customers] CHECK CONSTRAINT [CK_Balance]
GO
CREATE VIEW [sales].[OpenOrders]
AS
SELECT o.OrderNo, o.CustomerId, c.Email FROM sales.Orders o INNER JOIN dbo.Customers c ON c.Id = o.CustomerId
GO
EXEC sys.sp_addextendedproperty @name=N'MS_Description', @value=N'People who''ve bought' , @level0type=N'SCHEMA',@level0name=N'dbo', @level1type=N'TABLE',@level1name=N'Customers'
GO
EXEC sys.sp_addextendedproperty @name=N'MS_Description', @value=N'Login name' , @level0type=N'SCHEMA',@level0name=N'dbo', @level1type=N'TABLE',@level1name=N'Customers', @level2type=N'COLUMN',@level2name=N'Email'
GO
USE [master]
GO
