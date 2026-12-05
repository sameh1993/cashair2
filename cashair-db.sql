-- MySQL dump 10.13  Distrib 8.0.46, for Win64 (x86_64)
--
-- Host: 127.0.0.1    Database: cashier_db
-- ------------------------------------------------------
-- Server version	5.5.5-10.11.16-MariaDB

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `account_payments`
--

DROP TABLE IF EXISTS `account_payments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `account_payments` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `party_type` enum('customer','supplier') NOT NULL,
  `party_id` int(11) NOT NULL,
  `amount` decimal(12,2) NOT NULL,
  `payment_method` enum('cash','card','other') NOT NULL DEFAULT 'cash',
  `notes` text DEFAULT NULL,
  `created_by` int(11) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_account_payments_party` (`party_type`,`party_id`),
  KEY `idx_account_payments_date` (`created_at`)
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `account_payments`
--

LOCK TABLES `account_payments` WRITE;
/*!40000 ALTER TABLE `account_payments` DISABLE KEYS */;
INSERT INTO `account_payments` VALUES (1,'customer',3,20.50,'cash',NULL,2,'2026-12-01 14:50:26'),(8,'customer',3,20.00,'cash',NULL,1,'2026-12-04 18:08:38'),(9,'customer',3,184.00,'cash',NULL,1,'2026-12-05 10:09:42'),(10,'customer',3,100.00,'cash',NULL,1,'2026-12-05 22:43:13');
/*!40000 ALTER TABLE `account_payments` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `cash_drawer_logs`
--

DROP TABLE IF EXISTS `cash_drawer_logs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `cash_drawer_logs` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `entry_date` date NOT NULL,
  `opening_balance` decimal(10,2) NOT NULL DEFAULT 0.00,
  `cash_in` decimal(10,2) NOT NULL DEFAULT 0.00,
  `cash_out` decimal(10,2) NOT NULL DEFAULT 0.00,
  `notes` varchar(255) DEFAULT NULL,
  `created_by` int(11) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_cash_drawer_entry` (`entry_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `cash_drawer_logs`
--

LOCK TABLES `cash_drawer_logs` WRITE;
/*!40000 ALTER TABLE `cash_drawer_logs` DISABLE KEYS */;
/*!40000 ALTER TABLE `cash_drawer_logs` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `customers`
--

DROP TABLE IF EXISTS `customers`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `customers` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `name` varchar(150) NOT NULL,
  `phone` varchar(50) DEFAULT NULL,
  `address` varchar(255) DEFAULT NULL,
  `customer_type` enum('cash','credit') NOT NULL DEFAULT 'cash',
  `notes` text DEFAULT NULL,
  `active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `customers`
--

LOCK TABLES `customers` WRITE;
/*!40000 ALTER TABLE `customers` DISABLE KEYS */;
INSERT INTO `customers` VALUES (1,'عميل نقدي',NULL,NULL,'cash',NULL,1,'2026-11-21 12:11:18','2026-11-21 12:11:18'),(3,'عميل اجل','01235654987','25 ش محمد على','credit','العب يلا',1,'2026-11-26 19:30:49','2026-11-26 19:31:05');
/*!40000 ALTER TABLE `customers` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `delivery_payments`
--

DROP TABLE IF EXISTS `delivery_payments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `delivery_payments` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `invoice_id` int(11) NOT NULL,
  `amount` decimal(10,2) NOT NULL,
  `payment_method` enum('cash','card','other') NOT NULL DEFAULT 'cash',
  `notes` varchar(255) DEFAULT NULL,
  `created_by` int(11) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `fk_delivery_payments_invoice` (`invoice_id`),
  KEY `fk_delivery_payments_user` (`created_by`),
  CONSTRAINT `fk_delivery_payments_invoice` FOREIGN KEY (`invoice_id`) REFERENCES `invoices` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_delivery_payments_user` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=16 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `delivery_payments`
--

LOCK TABLES `delivery_payments` WRITE;
/*!40000 ALTER TABLE `delivery_payments` DISABLE KEYS */;
INSERT INTO `delivery_payments` VALUES (9,22,250.00,'cash','دفعة عند إنشاء طلب الدليفرى',1,'2026-12-04 23:00:04'),(11,26,100.00,'cash','دفعة عند إنشاء طلب الدليفرى',1,'2026-12-05 00:31:42'),(12,26,67.00,'cash',NULL,1,'2026-12-05 00:35:52'),(13,22,27.00,'cash',NULL,1,'2026-12-05 00:36:22'),(15,39,120.00,'cash','دفعة عند إنشاء طلب الدليفرى',1,'2026-12-05 21:06:37');
/*!40000 ALTER TABLE `delivery_payments` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `expenses`
--

DROP TABLE IF EXISTS `expenses`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `expenses` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `category` varchar(100) NOT NULL,
  `amount` decimal(10,2) NOT NULL,
  `expense_date` date NOT NULL,
  `description` text DEFAULT NULL,
  `created_by` int(11) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_expenses_date` (`expense_date`),
  KEY `idx_expenses_category` (`category`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `expenses`
--

LOCK TABLES `expenses` WRITE;
/*!40000 ALTER TABLE `expenses` DISABLE KEYS */;
INSERT INTO `expenses` VALUES (1,'إيجار',2500.00,'2026-12-04','سداد شهر 12',1,'2026-12-04 18:16:25'),(2,'مصاريف إدارية',1300.00,'2026-12-04','مصروف ادارى',1,'2026-12-04 18:16:51'),(3,'مصاريف شحن',600.00,'2026-12-04','نقل بضاعه',1,'2026-12-04 18:17:19'),(4,'كهرباء وماء',850.00,'2026-12-04','',1,'2026-12-04 18:17:36');
/*!40000 ALTER TABLE `expenses` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `installment_payments`
--

DROP TABLE IF EXISTS `installment_payments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `installment_payments` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `plan_id` int(11) NOT NULL,
  `amount` decimal(10,2) NOT NULL,
  `due_date` date NOT NULL,
  `is_paid` tinyint(1) DEFAULT 0,
  `paid_date` date DEFAULT NULL,
  `notes` text DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_installment_payments_plan` (`plan_id`),
  CONSTRAINT `fk_installment_payments_plan` FOREIGN KEY (`plan_id`) REFERENCES `installment_plans` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `installment_payments`
--

LOCK TABLES `installment_payments` WRITE;
/*!40000 ALTER TABLE `installment_payments` DISABLE KEYS */;
/*!40000 ALTER TABLE `installment_payments` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `installment_plans`
--

DROP TABLE IF EXISTS `installment_plans`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `installment_plans` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `invoice_id` int(11) NOT NULL,
  `customer_id` int(11) NOT NULL,
  `total_amount` decimal(10,2) NOT NULL,
  `down_payment` decimal(10,2) DEFAULT 0.00,
  `remaining` decimal(10,2) NOT NULL,
  `num_installments` int(11) NOT NULL,
  `installment_amount` decimal(10,2) NOT NULL,
  `start_date` date DEFAULT NULL,
  `notes` text DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_installment_customer` (`customer_id`),
  KEY `idx_installment_invoice` (`invoice_id`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `installment_plans`
--

LOCK TABLES `installment_plans` WRITE;
/*!40000 ALTER TABLE `installment_plans` DISABLE KEYS */;
/*!40000 ALTER TABLE `installment_plans` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `invoice_items`
--

DROP TABLE IF EXISTS `invoice_items`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `invoice_items` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `invoice_id` int(11) NOT NULL,
  `product_id` int(11) DEFAULT NULL,
  `product_name` varchar(255) NOT NULL,
  `barcode` varchar(100) DEFAULT NULL,
  `unit_price` decimal(10,2) NOT NULL,
  `quantity` decimal(10,3) NOT NULL,
  `subtotal` decimal(10,2) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `invoice_id` (`invoice_id`),
  KEY `product_id` (`product_id`),
  CONSTRAINT `invoice_items_ibfk_1` FOREIGN KEY (`invoice_id`) REFERENCES `invoices` (`id`) ON DELETE CASCADE,
  CONSTRAINT `invoice_items_ibfk_2` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=108 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `invoice_items`
--

LOCK TABLES `invoice_items` WRITE;
/*!40000 ALTER TABLE `invoice_items` DISABLE KEYS */;
INSERT INTO `invoice_items` VALUES (4,2,5,'خبز توست',NULL,18.00,1.000,18.00),(5,2,6,'جبنة رومي 250g',NULL,45.00,1.000,45.00),(10,3,6,'جبنة رومي 250g','6001234567895',45.00,1.000,45.00),(11,3,5,'خبز توست','6001234567894',18.00,1.000,18.00),(12,3,4,'لبن كامل الدسم','6001234567893',22.00,1.000,22.00),(13,3,7,'سكر 1kg','6001234567896',35.00,2.000,70.00),(17,1,6,'جبنة رومي 250g','6001234567895',45.00,1.000,45.00),(18,1,5,'خبز توست','6001234567894',18.00,1.000,18.00),(19,1,7,'سكر 1kg','6001234567896',35.00,1.000,35.00),(20,4,6,'جبنة رومي 250g',NULL,45.00,2.000,90.00),(21,4,7,'سكر 1kg',NULL,35.00,2.000,70.00),(22,5,8,'شاي أحمر 100ظرف',NULL,28.00,1.000,28.00),(23,5,4,'لبن كامل الدسم',NULL,22.00,1.000,22.00),(24,5,12,'TestUIProduct',NULL,12.50,1.000,12.50),(25,6,6,'جبنة رومي 250g',NULL,45.00,1.000,45.00),(26,6,12,'TestUIProduct',NULL,12.50,1.000,12.50),(27,6,8,'شاي أحمر 100ظرف',NULL,28.00,1.000,28.00),(28,7,12,'TestUIProduct',NULL,12.50,1.000,12.50),(29,7,5,'خبز توست',NULL,18.00,1.000,18.00),(30,7,7,'سكر 1kg',NULL,35.00,1.000,35.00),(31,7,6,'جبنة رومي 250g',NULL,45.00,1.000,45.00),(32,8,8,'شاي أحمر 100ظرف',NULL,28.00,1.000,28.00),(33,8,4,'لبن كامل الدسم',NULL,22.00,1.000,22.00),(34,8,9,'نسكافيه صغير',NULL,55.00,1.000,55.00),(35,8,1,'مياه معدنية 600ml',NULL,5.00,1.000,5.00),(36,9,2,'عصير برتقال 250ml',NULL,8.50,1.000,8.50),(37,9,3,'شيبسي كبير',NULL,15.00,1.000,15.00),(38,9,10,'بيبسي علبة',NULL,12.00,1.000,12.00),(39,10,9,'نسكافيه صغير',NULL,55.00,1.000,55.00),(40,10,8,'شاي أحمر 100ظرف',NULL,28.00,1.000,28.00),(41,10,5,'خبز توست',NULL,18.00,1.000,18.00),(42,10,1,'مياه معدنية 600ml',NULL,5.00,1.000,5.00),(43,14,4,'لبن كامل الدسم',NULL,22.00,1.000,22.00),(44,14,8,'شاي أحمر 100ظرف',NULL,28.00,1.000,28.00),(45,14,5,'خبز توست',NULL,18.00,1.000,18.00),(46,15,5,'خبز توست',NULL,18.00,1.000,18.00),(47,15,8,'شاي أحمر 100ظرف',NULL,28.00,1.000,28.00),(48,15,7,'سكر 1kg',NULL,35.00,4.000,140.00),(49,16,13,'مكرونه الملكه',NULL,70.00,3.000,210.00),(58,22,4,'لبن كامل الدسم',NULL,22.00,1.000,22.00),(59,22,3,'شيبسي كبير',NULL,15.00,1.000,15.00),(60,22,13,'مكرونه الملكه',NULL,70.00,1.000,70.00),(68,26,4,'لبن كامل الدسم',NULL,22.00,1.000,22.00),(69,26,3,'شيبسي كبير',NULL,15.00,1.000,15.00),(70,27,7,'سكر 1kg',NULL,35.00,1.000,35.00),(71,27,6,'جبنة رومي 250g',NULL,45.00,1.000,45.00),(72,27,5,'خبز توست',NULL,18.00,1.000,18.00),(73,28,13,'مكرونه الملكه',NULL,70.00,1.000,70.00),(74,28,4,'لبن كامل الدسم',NULL,22.00,1.000,22.00),(75,28,8,'شاي أحمر 100ظرف',NULL,28.00,1.000,28.00),(80,31,7,'سكر 1kg',NULL,35.00,1.000,35.00),(81,31,6,'جبنة رومي 250g',NULL,45.00,1.000,45.00),(82,31,5,'خبز توست',NULL,18.00,1.000,18.00),(83,32,4,'لبن كامل الدسم',NULL,22.00,1.000,22.00),(84,32,2,'عصير برتقال 250ml',NULL,8.50,1.000,8.50),(85,32,8,'شاي أحمر 100ظرف',NULL,28.00,1.000,28.00),(86,32,10,'بيبسي علبة',NULL,12.00,1.000,12.00),(87,33,13,'مكرونه الملكه',NULL,70.00,1.000,70.00),(88,33,4,'لبن كامل الدسم',NULL,22.00,2.000,44.00),(89,33,9,'نسكافيه صغير',NULL,55.00,1.000,55.00),(94,36,7,'سكر 1kg',NULL,35.00,1.000,35.00),(95,36,4,'لبن كامل الدسم',NULL,22.00,1.000,22.00),(96,36,6,'جبنة رومي 250g',NULL,45.00,1.000,45.00),(97,36,10,'بيبسي علبة',NULL,12.00,1.000,12.00),(98,37,2,'عصير برتقال 250ml',NULL,8.50,1.000,8.50),(99,37,9,'نسكافيه صغير',NULL,55.00,1.000,55.00),(100,37,1,'مياه معدنية 600ml',NULL,5.00,1.000,5.00),(101,38,13,'مكرونه الملكه',NULL,70.00,1.000,70.00),(102,38,8,'شاي أحمر 100ظرف',NULL,28.00,1.000,28.00),(103,39,4,'لبن كامل الدسم',NULL,22.00,1.000,22.00),(104,39,2,'عصير برتقال 250ml',NULL,8.50,1.000,8.50),(105,39,7,'سكر 1kg',NULL,35.00,1.000,35.00),(106,40,7,'سكر 1kg',NULL,35.00,1.000,35.00),(107,40,8,'شاي أحمر 100ظرف',NULL,28.00,1.000,28.00);
/*!40000 ALTER TABLE `invoice_items` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `invoices`
--

DROP TABLE IF EXISTS `invoices`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `invoices` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `invoice_number` varchar(50) NOT NULL,
  `total` decimal(10,2) NOT NULL,
  `discount` decimal(10,2) DEFAULT 0.00,
  `net_total` decimal(10,2) NOT NULL,
  `paid_amount` decimal(10,2) DEFAULT 0.00,
  `change_amount` decimal(10,2) DEFAULT 0.00,
  `payment_method` enum('cash','card','other') DEFAULT 'cash',
  `items_count` int(11) DEFAULT 0,
  `notes` text DEFAULT NULL,
  `cashier_id` int(11) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `customer_id` int(11) DEFAULT NULL,
  `customer_name` varchar(150) DEFAULT NULL,
  `customer_phone` varchar(50) DEFAULT NULL,
  `customer_address` varchar(255) DEFAULT NULL,
  `order_type` enum('local','delivery') NOT NULL DEFAULT 'local',
  `manufacturing_cost` decimal(10,2) NOT NULL DEFAULT 0.00,
  `delivery_fee` decimal(10,2) NOT NULL DEFAULT 0.00,
  `delivery_status` enum('preparing','delivered','settled') DEFAULT NULL,
  `delivered_at` datetime DEFAULT NULL,
  `settled_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `invoice_number` (`invoice_number`),
  KEY `cashier_id` (`cashier_id`),
  KEY `idx_invoices_created_at` (`created_at`),
  CONSTRAINT `invoices_ibfk_1` FOREIGN KEY (`cashier_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=41 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `invoices`
--

LOCK TABLES `invoices` WRITE;
/*!40000 ALTER TABLE `invoices` DISABLE KEYS */;
INSERT INTO `invoices` VALUES (1,'INV-20261121-254320',98.00,0.00,98.00,133.00,35.00,'cash',3,'',1,'2026-11-21 12:14:14',NULL,NULL,NULL,NULL,'local',0.00,0.00,NULL,NULL,NULL),(2,'INV-20261121-649123',63.00,0.00,63.00,63.00,0.00,'cash',2,'',1,'2026-11-21 12:37:29',NULL,NULL,NULL,NULL,'local',0.00,0.00,NULL,NULL,NULL),(3,'INV-20261122-279744',155.00,0.00,155.00,155.00,0.00,'cash',4,'',1,'2026-11-22 06:34:39',1,'عميل نقدي',NULL,NULL,'local',0.00,0.00,NULL,NULL,NULL),(4,'INV-20261126-146310',160.00,0.00,160.00,160.00,0.00,'cash',2,'',1,'2026-11-26 11:22:26',1,'عميل نقدي',NULL,NULL,'local',0.00,0.00,NULL,NULL,NULL),(5,'INV-20261126-361932',62.50,0.00,62.50,62.50,0.00,'cash',3,'',1,'2026-11-26 19:29:21',1,'عميل نقدي',NULL,NULL,'local',0.00,0.00,NULL,NULL,NULL),(6,'INV-20261129-746946',85.50,0.00,85.50,85.50,0.00,'cash',3,'',1,'2026-11-29 18:59:06',1,'عميل نقدي',NULL,NULL,'local',0.00,0.00,NULL,NULL,NULL),(7,'INV-20261201-961251',110.50,0.00,110.50,110.50,0.00,'cash',4,'',2,'2026-12-01 13:49:21',1,'عميل نقدي',NULL,NULL,'local',0.00,0.00,NULL,NULL,NULL),(8,'INV-20261201-485227',110.00,0.00,110.00,110.00,0.00,'cash',4,'',2,'2026-12-01 13:58:05',3,'عميل اجل','01235654987','25 ش محمد على','local',0.00,0.00,NULL,NULL,NULL),(9,'INV-20261201-737066',35.50,0.00,35.50,15.00,0.00,'cash',3,'',2,'2026-12-01 14:02:17',3,'عميل اجل','01235654987','25 ش محمد على','local',0.00,0.00,NULL,NULL,NULL),(10,'INV-20261202-197599',106.00,0.00,106.00,50.00,0.00,'cash',4,'',1,'2026-12-02 11:16:37',3,'عميل اجل','01235654987','25 ش محمد على','local',0.00,0.00,NULL,NULL,NULL),(14,'INV-20261204-371849',68.00,0.00,68.00,20.00,0.00,'cash',3,'',1,'2026-12-04 18:19:31',3,'عميل اجل','01235654987','25 ش محمد على','local',0.00,0.00,NULL,NULL,NULL),(15,'INV-20261204-943469',186.00,0.00,186.00,86.00,0.00,'cash',3,'',1,'2026-12-04 19:02:23',3,'عميل اجل','01235654987','25 ش محمد على','local',0.00,0.00,NULL,NULL,NULL),(16,'INV-20261204-513018',210.00,0.00,210.00,210.00,0.00,'card',1,'',1,'2026-12-04 19:11:53',1,'عميل نقدي',NULL,NULL,'local',0.00,0.00,NULL,NULL,NULL),(22,'DEL-20261204-204625',277.00,0.00,277.00,277.00,0.00,'cash',3,'طلب دليفرى',1,'2026-12-04 23:00:04',3,'عميل اجل','01235654987','25 ش محمد على','delivery',150.00,20.00,'settled','2026-12-05 02:36:22','2026-12-05 02:36:22'),(26,'DEL-20261205-702773',167.00,0.00,167.00,167.00,0.00,'cash',2,'طلب دليفرى',1,'2026-12-05 00:31:42',3,'عميل اجل','01235654987','25 ش محمد على','delivery',130.00,0.00,'settled','2026-12-05 02:35:52','2026-12-05 02:35:52'),(27,'INV-20261205-431048',98.00,0.00,98.00,98.00,0.00,'cash',3,'',1,'2026-12-05 10:10:31',1,'عميل نقدي',NULL,NULL,'local',0.00,0.00,NULL,NULL,NULL),(28,'INV-20261205-523485',120.00,0.00,120.00,120.00,0.00,'cash',3,'',1,'2026-12-05 10:12:03',1,'عميل نقدي',NULL,NULL,'local',0.00,0.00,NULL,NULL,NULL),(31,'INV-20261205-164435',98.00,0.00,98.00,98.00,0.00,'cash',3,'',1,'2026-12-05 18:42:44',1,'عميل نقدي',NULL,NULL,'local',0.00,0.00,NULL,NULL,NULL),(32,'INV-20261205-666704',70.50,0.00,70.50,49.96,0.00,'cash',4,'',1,'2026-12-05 19:07:46',3,'عميل اجل','01235654987','25 ش محمد على','local',0.00,0.00,NULL,NULL,NULL),(33,'INV-20261205-795660',169.00,0.00,169.00,169.00,0.00,'cash',3,'',1,'2026-12-05 19:09:55',1,'عميل نقدي',NULL,NULL,'local',0.00,0.00,NULL,NULL,NULL),(36,'INV-20261205-875188',114.00,0.00,114.00,50.00,0.00,'cash',4,'',1,'2026-12-05 20:51:15',3,'عميل اجل','01235654987','25 ش محمد على','local',0.00,0.00,NULL,NULL,NULL),(37,'INV-20261205-928922',68.50,0.00,68.50,68.50,0.00,'cash',3,'',1,'2026-12-05 20:52:08',1,'عميل نقدي',NULL,NULL,'local',0.00,0.00,NULL,NULL,NULL),(38,'INV-20261205-723117',98.00,0.00,98.00,98.00,0.00,'cash',2,'',1,'2026-12-05 21:05:23',1,'عميل نقدي',NULL,NULL,'local',0.00,0.00,NULL,NULL,NULL),(39,'DEL-20261205-797783',245.00,0.00,245.00,120.00,0.00,'cash',3,'طلب دليفرى',1,'2026-12-05 21:06:37',3,'عميل اجل','01235654987','25 ش محمد على','delivery',150.00,60.00,'preparing',NULL,NULL),(40,'INV-20261205-682788',63.00,0.00,63.00,63.00,0.00,'cash',2,'',1,'2026-12-05 22:44:42',1,'عميل نقدي',NULL,NULL,'local',0.00,0.00,NULL,NULL,NULL);
/*!40000 ALTER TABLE `invoices` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `partner_ledger`
--

DROP TABLE IF EXISTS `partner_ledger`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `partner_ledger` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `partner_id` int(11) NOT NULL,
  `source_type` varchar(30) NOT NULL,
  `source_id` int(11) DEFAULT NULL,
  `amount` decimal(12,2) NOT NULL,
  `notes` text DEFAULT NULL,
  `created_by` int(11) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `partner_id` (`partner_id`),
  KEY `created_by` (`created_by`),
  CONSTRAINT `partner_ledger_ibfk_1` FOREIGN KEY (`partner_id`) REFERENCES `partners` (`id`) ON DELETE CASCADE,
  CONSTRAINT `partner_ledger_ibfk_2` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `partner_ledger`
--

LOCK TABLES `partner_ledger` WRITE;
/*!40000 ALTER TABLE `partner_ledger` DISABLE KEYS */;
/*!40000 ALTER TABLE `partner_ledger` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `partners`
--

DROP TABLE IF EXISTS `partners`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `partners` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `name` varchar(150) NOT NULL,
  `type` enum('customer','supplier') NOT NULL,
  `phone` varchar(50) DEFAULT NULL,
  `address` varchar(255) DEFAULT NULL,
  `notes` text DEFAULT NULL,
  `active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_partner_name_type` (`name`,`type`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `partners`
--

LOCK TABLES `partners` WRITE;
/*!40000 ALTER TABLE `partners` DISABLE KEYS */;
/*!40000 ALTER TABLE `partners` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `product_categories`
--

DROP TABLE IF EXISTS `product_categories`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `product_categories` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `name` (`name`)
) ENGINE=InnoDB AUTO_INCREMENT=71 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `product_categories`
--

LOCK TABLES `product_categories` WRITE;
/*!40000 ALTER TABLE `product_categories` DISABLE KEYS */;
INSERT INTO `product_categories` VALUES (1,'عام','2026-11-25 18:13:22'),(10,'مشروبات','2026-11-25 18:51:50');
/*!40000 ALTER TABLE `product_categories` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `products`
--

DROP TABLE IF EXISTS `products`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `products` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `name` varchar(255) NOT NULL,
  `barcode` varchar(100) DEFAULT NULL,
  `category` varchar(100) NOT NULL DEFAULT 'عام',
  `price` decimal(10,2) NOT NULL DEFAULT 0.00,
  `cost_price` decimal(12,3) NOT NULL DEFAULT 0.000,
  `stock` decimal(12,3) NOT NULL DEFAULT 0.000,
  `min_quantity` int(11) DEFAULT 5,
  `unit` varchar(30) DEFAULT 'قطعة',
  `description` text DEFAULT NULL,
  `active` tinyint(1) DEFAULT 1,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `barcode` (`barcode`)
) ENGINE=InnoDB AUTO_INCREMENT=14 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `products`
--

LOCK TABLES `products` WRITE;
/*!40000 ALTER TABLE `products` DISABLE KEYS */;
INSERT INTO `products` VALUES (1,'مياه معدنية 600ml','6001234567890','مشروبات',5.00,0.000,97.000,5,'قطعة',NULL,1,'2026-11-21 11:45:56','2026-12-05 20:52:08'),(2,'عصير برتقال 250ml','6001234567891','عام',8.50,0.000,47.000,5,'علبة',NULL,1,'2026-11-21 11:45:56','2026-12-05 21:07:31'),(3,'شيبسي كبير','6001234567892','مشروبات',15.00,0.000,27.000,5,'قطعة',NULL,1,'2026-11-21 11:45:56','2026-12-05 00:36:36'),(4,'لبن كامل الدسم','6001234567893','عام',22.00,0.000,9.000,5,'كرتون',NULL,1,'2026-11-21 11:45:56','2026-12-05 21:07:31'),(5,'خبز توست','6001234567894','عام',18.00,0.000,6.000,5,'قطعة',NULL,1,'2026-11-21 11:45:56','2026-12-05 18:42:44'),(6,'جبنة رومي 250g','6001234567895','عام',45.00,0.000,1.000,5,'قطعة',NULL,1,'2026-11-21 11:45:56','2026-12-05 22:37:15'),(7,'سكر 1kg','6001234567896','عام',35.00,0.000,12.000,5,'كيلو',NULL,1,'2026-11-21 11:45:56','2026-12-05 22:44:42'),(8,'شاي أحمر 100ظرف','6001234567897','مشروبات',28.00,0.000,8.000,5,'علبة',NULL,1,'2026-11-21 11:45:56','2026-12-05 22:44:42'),(9,'نسكافيه صغير','6001234567898','عام',55.00,0.000,8.000,5,'علبة',NULL,1,'2026-11-21 11:45:56','2026-12-05 20:52:08'),(10,'بيبسي علبة','6001234567899','مشروبات',12.00,0.000,58.000,5,'علبة',NULL,1,'2026-11-21 11:45:56','2026-12-05 20:51:15'),(12,'TestUIProduct','TESTUI123','عام',12.50,8.000,0.000,2,'قطعة',NULL,0,'2026-11-25 19:11:18','2026-12-05 22:37:15'),(13,'مكرونه الملكه','6223001512509','عام',70.00,50.000,53.000,5,'قطعة',NULL,1,'2026-12-04 19:10:06','2026-12-05 22:37:06');
/*!40000 ALTER TABLE `products` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `return_invoice_items`
--

DROP TABLE IF EXISTS `return_invoice_items`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `return_invoice_items` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `return_invoice_id` int(11) NOT NULL,
  `product_id` int(11) DEFAULT NULL,
  `product_name` varchar(255) NOT NULL,
  `quantity` decimal(10,3) NOT NULL,
  `unit_price` decimal(10,2) NOT NULL,
  `total` decimal(10,2) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_return_items_return` (`return_invoice_id`),
  CONSTRAINT `fk_return_items_return` FOREIGN KEY (`return_invoice_id`) REFERENCES `return_invoices` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `return_invoice_items`
--

LOCK TABLES `return_invoice_items` WRITE;
/*!40000 ALTER TABLE `return_invoice_items` DISABLE KEYS */;
INSERT INTO `return_invoice_items` VALUES (1,1,7,'سكر 1kg',1.000,35.00,35.00),(2,2,7,'سكر 1kg',1.000,35.00,35.00),(3,3,6,'جبنة رومي 250g',1.000,45.00,45.00),(4,4,10,'بيبسي علبة',1.000,12.00,12.00),(9,9,4,'لبن كامل الدسم',1.000,22.00,22.00),(10,9,2,'عصير برتقال 250ml',1.000,8.50,8.50);
/*!40000 ALTER TABLE `return_invoice_items` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `return_invoices`
--

DROP TABLE IF EXISTS `return_invoices`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `return_invoices` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `original_invoice_id` int(11) NOT NULL,
  `customer_id` int(11) DEFAULT NULL,
  `customer_name` varchar(150) DEFAULT NULL,
  `total_refund` decimal(10,2) NOT NULL DEFAULT 0.00,
  `reason` text DEFAULT NULL,
  `created_by` int(11) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_return_original` (`original_invoice_id`),
  KEY `idx_return_created_by` (`created_by`)
) ENGINE=InnoDB AUTO_INCREMENT=10 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `return_invoices`
--

LOCK TABLES `return_invoices` WRITE;
/*!40000 ALTER TABLE `return_invoices` DISABLE KEYS */;
INSERT INTO `return_invoices` VALUES (1,3,1,'عميل نقدي',35.00,'',1,'2026-11-26 10:15:08'),(2,3,1,'عميل نقدي',35.00,'',1,'2026-11-26 10:32:44'),(3,6,1,'عميل نقدي',45.00,'',1,'2026-11-29 19:00:45'),(4,9,3,'عميل اجل',12.00,'',1,'2026-12-03 10:35:39'),(9,39,3,'عميل اجل',30.50,'',1,'2026-12-05 21:07:31');
/*!40000 ALTER TABLE `return_invoices` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `sessions`
--

DROP TABLE IF EXISTS `sessions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `sessions` (
  `sid` varchar(128) NOT NULL,
  `sess` longtext NOT NULL,
  `expires` bigint(20) NOT NULL,
  PRIMARY KEY (`sid`),
  KEY `idx_sessions_expires` (`expires`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `sessions`
--

LOCK TABLES `sessions` WRITE;
/*!40000 ALTER TABLE `sessions` DISABLE KEYS */;
INSERT INTO `sessions` VALUES ('-pE3_Tq1cCNbEr_YBgVOZDoH5QSEjmX2','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-05T05:01:18.646Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796446878776),('0fwA8kFIuTkNzmKVkQClk49-kmyvmGzO','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-05T04:54:05.926Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796446446950),('1uBXZtyk-5r1JE1Pc2kl1Yr3k7DtvSJn','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-05T06:42:29.304Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796452949508),('2my48EdedH6_Fl7dVBv67riMWkKZ3vnJ','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-02T21:20:31.351Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796246431525),('2UBEym1q23X45HzLlHmAhC86YhEFc0ul','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-02T21:15:13.679Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796246113845),('3RfG2FozKwNsNQ5yr61qPmrKvVkt4yFK','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-05T04:50:20.105Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796446220289),('4aYr-AWusokvdhNmnnCz3MQVt5x3kXIY','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-02T06:28:35.371Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796192915577),('4w_Uk7l__tq2E8iFtWZ0L965N58BdVNI','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-11-26T02:05:47.022Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1795674541399),('5-g-3liMy4F0bWX7P1x5K_vBDsMngiYs','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-05T04:56:15.709Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796446576756),('5GbMNC1DCd91IJCp01e_vNEsREilRyFp','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-03T05:57:47.599Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796281847374),('7L9pW5gsHPeoBVSIIJPl-b2nB1tDr8ar','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-11-29T07:43:46.510Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1795938226636),('7Tq0_C44YlRA8gUesjPzDuI0drmlYh6-','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-02T19:55:22.653Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796241322767),('8E_mFtJbMcbvbzLY-KUzF5Hwjhsmv7S3','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-02T19:55:16.431Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796241316776),('8E9q59A8xobbJTUul0Yy7sviGIayGT7U','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-02T19:15:38.658Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796247552787),('8pDSlyOTkPz7FGn-nIUc4h-Zxe7JI9A_','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-05T04:54:45.597Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796446485676),('AAcKO8MkoWckImpQ3ZHntP6LIjwqHbsQ','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-11-21T20:21:41.861Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1795292502026),('aQXyoJeMsR1ApNxwpLZ51FEWbGRpjWW7','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-05T04:54:15.070Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796446456032),('B2QUNxeITAaf-tshZQMz51w8kDcc-Qyc','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-02T05:42:02.976Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796193019331),('b3Ylc_aT-FChfaryXRxYolawQPGpniJa','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-06T01:17:56.712Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796519876835),('b4_Ww-0EZIx9VSwyYPrkzgbj7BiTBiNH','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-11-30T01:51:56.770Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796003516918),('bfMKHS4AlGYAO1d9YEQHaXKVFzm0AFUN','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-11-26T02:13:31.279Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1795659232939),('bl0Vs04GNe9YSX-KKISnQ3U934xptm2q','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-03T18:33:23.821Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796325083678),('bRSI6d8crvH2hJ9wwcPlXvl2VGiDtm3p','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-02T19:43:11.486Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796240591630),('bvlz_gaZzC8xxrWOhFbVTwGWHoR_5043','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-05T03:01:25.913Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796440313035),('BVV1emZClDHMRLwfyzcyxkuqk4H-6OA2','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-05T04:46:26.849Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796445986950),('C00Z8q7560R1QTKLWZ9o2Qm7d0nE64NG','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-02T07:38:04.964Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796197085227),('c067MBYdHb0GYVCmjOv037HXrsNA7ZZe','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-05T04:55:51.825Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796446552809),('Ca38bDSLSBB1DvcaOKg8m1uJtdL278se','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-05T16:31:44.463Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796494344280),('ceRnw_rakp8WLlmgny1nuOXPm6KPFbFC','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-11-27T05:58:48.566Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":2,\"username\":\"ahmed\",\"full_name\":\"احمد سيد محمد\",\"role\":\"cashier\"}}',1795759189082),('cP8V5cN0reVpPv5996RePrrrsj48fIDx','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-11-29T07:43:52.509Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1795938232722),('D27x9K4eSkJeEDb9H1qIaw7Tc8wbS8Bb','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-02T19:56:12.180Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796241372347),('DbVISW_D9QuQmgx243dsvDCMp4-EigHd','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-02T05:51:06.034Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796190666152),('E2Gr2WlESr4vzkoekZyO43MCx29NoUYq','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-02T06:26:57.008Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796192817114),('eFsvIZULWkN6Ku93pujmWG1gITpojhYw','{\"cookie\":{\"originalMaxAge\":28799999,\"expires\":\"2026-12-02T19:48:12.936Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796240893127),('En9fUoLbiKQYpGffSRyRHOQGY-gqrfON','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-02T19:56:23.039Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796241383146),('eRWBrHmjtGIjBm8ayLG08w2YFc_fuFIL','{\"cookie\":{\"originalMaxAge\":28799999,\"expires\":\"2026-12-05T04:53:56.120Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796446437278),('EXTTsEDpYso6Ry0gta6zFQ4nZCLiGXfh','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-02T05:51:20.910Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796190681021),('FsiLZXiYJQ1cWxIfY1IQ-cQQOyonDeE8','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-06T01:16:36.408Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796519797171),('FtmEHSycc6cU3TQF-l9u3VlKXklGt3oz','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-06T01:30:56.921Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796527180176),('gBHPohpBzgG4n5qkF5nbHLJ5ICE7cTdH','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-11-26T02:14:36.797Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1795659276797),('gDJllJdw2OdRD8vostLpky6mHFIVzuuQ','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-05T04:53:17.770Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796446398859),('hAubc6xZ-iU3KVO0Xk3Fhrr9krUm3_aK','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-05T06:40:58.229Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796452858330),('hOcPYhFRa5ij3e7nj_qLwzEKo8zWb7t5','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-11-30T03:06:33.676Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796007993793),('i64qDB5pnbofvGnqSnirPFBqtwc2483L','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-02T05:52:41.919Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796192939022),('IFq1wldDQN9YEyteGKo7Mo5LGlVYD1Bn','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-02T19:46:12.508Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796240772707),('IYtxZYOXODZdlK5SPrA0dwhBcgQYP9Tw','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-01T19:14:36.452Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796161715133),('j3nLevNTiUkVZl7oOnm3weh4OscvwrBr','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-02T21:18:29.950Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796246310125),('JgaVkAphlwHCcVy_2DSND5jvR55-92Aq','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-02T19:52:42.084Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796241162294),('Jvxyvis4eL1wOiKf4QktddABFXrUXJJk','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-05T04:56:06.573Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796446566718),('kja4QnNrQaUF_8M2Zr8tlyIgA47aMNLU','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-11-29T07:26:18.667Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1795937534333),('KlbNVnwohPWmqxME9H2GaTaSeTAtMtfZ','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-05T02:08:10.445Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796461428218),('l9zaYKw-jyx28f3FZs-qld7yurcOTp0e','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-05T04:54:40.740Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796446480868),('lhk6UgiFTh8tQrI9tJQ_5S0NTxEORiph','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-11-26T15:46:19.340Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1795720946327),('LksUXqi-QuzPnAhuaqul0C9SUgqe-jMG','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-05T06:39:23.595Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796452763695),('m1RUZKzPyZqGhgUjhmi2vn_9qqnvnoiq','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-05T06:39:15.943Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796452756062),('mWtC8PVXhW-88b9gzEIz9uPkMttO-lxY','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-05T06:44:55.353Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796453095541),('Na0awlqqW62v958vQUrukW9c9lgTZYvR','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-11-30T03:07:06.550Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796008026692),('NzwJ1PEeNt5APV8kNYweHLz98mYLt1jP','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-02T19:54:46.077Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796241286479),('odf3dIkK9aatcDnky-HJw5JPNe7Be3mM','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-06T02:41:44.390Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796539560700),('PgBUdeK3x1mX7VSVM0Lg9o-v-rBEjoTD','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-05T06:39:32.692Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796452772889),('pv67f38BpWBzN02AQgC1kB2T_huidFZr','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-05T05:00:08.910Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796446809020),('pXG-swFfQd9016VoSPq8JQIk_Gq4tJO_','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-02T19:42:34.521Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796240554976),('Q5ybtlC6QwecoOrXDiN4IxJwkHsKx6gJ','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-05T04:54:40.968Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796446481089),('Q7tyCzpSKWgbXlXxP0ZdHlnVi6O8YU00','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-02T07:38:35.656Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796197116015),('qo9AQCxxowyXusZnHWfN8OOeOcxZLqh9','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-05T04:54:34.875Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796446475855),('R0kFNiPvoskI_wL8aaNZ104ctcv8CWG7','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-11-30T01:34:33.379Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796018551502),('rK3BN9Mi-BrJ0g1v-s9xZTc3VGpMr0KB','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-11-21T20:11:45.079Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1795293554986),('rQX-snb6XxuhPWUkYhSJ_tbahU15Jd5C','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-02T19:47:38.381Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796240858704),('rTMt40wpGk5H93j_ku4GEQOTVq-xlcuX','{\"cookie\":{\"originalMaxAge\":28799999,\"expires\":\"2026-12-05T05:01:08.532Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796446869639),('RuWHs0ngwdY8lAovxLnA3jrjwuDh7P2z','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-05T04:56:16.834Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796446576969),('s08KDMuVv8fSf5sjzaUQdviRDuEDGNy5','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-02T19:42:44.794Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796240565008),('SBX_L4kftFtP5HhZT9Fim7oAaEDzZzh2','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-06T01:17:31.820Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796519851938),('SgFPT3OjVoUVLKVH-SJA2PUVdQ_CHDU2','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-02T21:20:43.851Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796246443945),('Si6bBkmkAOgPw663cxKTPyjqNG4TCBTB','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-02T06:26:47.020Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796192807290),('sS_KlhE1Q4DQbKRQ07v1BIk7qcCiqI5W','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-11-26T02:15:35.585Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1795662678751),('ttu-9c1xZlzgnMYNOpS2dX1VYtNyaQLP','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-05T06:39:41.677Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796452781823),('u-JO1hbpEV0kMkmXJkWKN189f6evR_mU','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-06T01:16:45.685Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796519805802),('UJwDPPc6mJLbFaTDWiMhxPVcTrs0KSrW','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-02T19:46:14.790Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796240774922),('uUL1HkrCAhvx17pHHLk3ecNkp_cYzgvi','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-05T05:01:18.873Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796446878993),('v0R3yAADftUSRZR3oxZD9VJk__USkevt','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-05T05:00:09.118Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796446809236),('vH7mPpGGKn5Wxhvd10p7W7f7CUnIXMDj','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-05T04:46:26.509Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796445986720),('w02h3SE7x-GodyHWy5F42kwKQVYMXGVB','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-02T19:50:09.665Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796241009827),('wPdC3INflBrrMesGnMfIlLruvlYfcnJf','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-05T06:39:10.395Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796452750395),('x9oCORNUQY6pPpN0kmYpSnI1LyfljbGk','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-02T19:52:42.417Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796241162796),('xF2y3iHFt3ii2ZHh-g6M_9EUwQiKDgGR','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-05T04:55:16.194Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796446516353),('xFLEYK_iQm99cvLiLV2hnSn6a7iYiT33','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-11-30T03:14:42.576Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796008482732),('XRAlzePXZvVg_9FEEk1JPb8SYqiMNQaO','{\"cookie\":{\"originalMaxAge\":28799999,\"expires\":\"2026-12-05T04:55:51.579Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796446551744),('Y_h3uPGFM1suCriwNbACkBRDenChgDm3','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-05T04:56:51.547Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796455209460),('Y2LH4K9xbMC1jeIx1WFR6R9RMGuekc6j','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-02T19:55:46.658Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796241346834),('yz5Lz3eZtHHsMghlVgKLcLrEknLlVsYC','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-02T19:57:19.311Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1796241439480),('Zba2qTIfkSrDv5MOQ4LZG2BjdOYwF-SG','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-11-26T02:14:14.137Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":1,\"username\":\"admin\",\"full_name\":\"المدير\",\"role\":\"admin\"}}',1795662662276),('ZDHd44F8iNObotjN2W2vogV_v_Y1OrgA','{\"cookie\":{\"originalMaxAge\":28800000,\"expires\":\"2026-12-01T19:15:26.085Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"id\":2,\"username\":\"ahmed\",\"full_name\":\"احمد سيد محمد\",\"role\":\"cashier\"}}',1796165577990);
/*!40000 ALTER TABLE `sessions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `settings`
--

DROP TABLE IF EXISTS `settings`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `settings` (
  `key` varchar(100) NOT NULL,
  `value` text DEFAULT NULL,
  PRIMARY KEY (`key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `settings`
--

LOCK TABLES `settings` WRITE;
/*!40000 ALTER TABLE `settings` DISABLE KEYS */;
INSERT INTO `settings` VALUES ('currency','ج.م'),('currency_position','after'),('low_stock_alert','5'),('receipt_footer','شكراً لزيارتكم'),('return_pin','sameh20032'),('sales_warehouse_id','1'),('shop_name','محلي'),('show_stock','1'),('tax_enabled','0'),('tax_rate','14');
/*!40000 ALTER TABLE `settings` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `shop_settings`
--

DROP TABLE IF EXISTS `shop_settings`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `shop_settings` (
  `id` int(11) NOT NULL DEFAULT 1,
  `shop_name` varchar(200) NOT NULL DEFAULT 'محلي',
  `address` varchar(255) DEFAULT NULL,
  `phone` varchar(50) DEFAULT NULL,
  `phone2` varchar(50) DEFAULT NULL,
  `tax_number` varchar(100) DEFAULT NULL,
  `logo_url` varchar(500) DEFAULT NULL,
  `invoice_note` text DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `shop_settings`
--

LOCK TABLES `shop_settings` WRITE;
/*!40000 ALTER TABLE `shop_settings` DISABLE KEYS */;
INSERT INTO `shop_settings` VALUES (1,'التوحيد النور','28ش محمد الدغيديى متفرع من حسن  التهامى','012456321654','010265498654','32165498725','','شكرا للتعامل معانا');
/*!40000 ALTER TABLE `shop_settings` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `stock_count_items`
--

DROP TABLE IF EXISTS `stock_count_items`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `stock_count_items` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `stock_count_id` int(11) NOT NULL,
  `product_id` int(11) NOT NULL,
  `product_name` varchar(255) NOT NULL,
  `system_quantity` decimal(12,3) NOT NULL DEFAULT 0.000,
  `actual_quantity` decimal(12,3) NOT NULL DEFAULT 0.000,
  `difference_quantity` decimal(12,3) NOT NULL DEFAULT 0.000,
  `unit_price` decimal(12,2) NOT NULL DEFAULT 0.00,
  `difference_value` decimal(12,2) NOT NULL DEFAULT 0.00,
  PRIMARY KEY (`id`),
  KEY `stock_count_id` (`stock_count_id`),
  KEY `product_id` (`product_id`),
  CONSTRAINT `stock_count_items_ibfk_1` FOREIGN KEY (`stock_count_id`) REFERENCES `stock_counts` (`id`) ON DELETE CASCADE,
  CONSTRAINT `stock_count_items_ibfk_2` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `stock_count_items`
--

LOCK TABLES `stock_count_items` WRITE;
/*!40000 ALTER TABLE `stock_count_items` DISABLE KEYS */;
/*!40000 ALTER TABLE `stock_count_items` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `stock_counts`
--

DROP TABLE IF EXISTS `stock_counts`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `stock_counts` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `count_number` varchar(60) NOT NULL,
  `warehouse_id` int(11) NOT NULL,
  `notes` text DEFAULT NULL,
  `created_by` int(11) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `applied_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `count_number` (`count_number`),
  KEY `warehouse_id` (`warehouse_id`),
  KEY `created_by` (`created_by`),
  CONSTRAINT `stock_counts_ibfk_1` FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses` (`id`),
  CONSTRAINT `stock_counts_ibfk_2` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `stock_counts`
--

LOCK TABLES `stock_counts` WRITE;
/*!40000 ALTER TABLE `stock_counts` DISABLE KEYS */;
/*!40000 ALTER TABLE `stock_counts` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `stock_document_items`
--

DROP TABLE IF EXISTS `stock_document_items`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `stock_document_items` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `document_id` int(11) NOT NULL,
  `product_id` int(11) NOT NULL,
  `product_name` varchar(255) NOT NULL,
  `quantity` decimal(12,3) NOT NULL,
  `unit_price` decimal(12,2) NOT NULL DEFAULT 0.00,
  `line_total` decimal(12,2) NOT NULL DEFAULT 0.00,
  PRIMARY KEY (`id`),
  KEY `document_id` (`document_id`),
  KEY `product_id` (`product_id`),
  CONSTRAINT `stock_document_items_ibfk_1` FOREIGN KEY (`document_id`) REFERENCES `stock_documents` (`id`) ON DELETE CASCADE,
  CONSTRAINT `stock_document_items_ibfk_2` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `stock_document_items`
--

LOCK TABLES `stock_document_items` WRITE;
/*!40000 ALTER TABLE `stock_document_items` DISABLE KEYS */;
/*!40000 ALTER TABLE `stock_document_items` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `stock_documents`
--

DROP TABLE IF EXISTS `stock_documents`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `stock_documents` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `document_number` varchar(60) NOT NULL,
  `document_type` varchar(30) NOT NULL,
  `warehouse_id` int(11) NOT NULL,
  `partner_id` int(11) DEFAULT NULL,
  `subtotal` decimal(12,2) NOT NULL DEFAULT 0.00,
  `paid_amount` decimal(12,2) NOT NULL DEFAULT 0.00,
  `debt_delta` decimal(12,2) NOT NULL DEFAULT 0.00,
  `notes` text DEFAULT NULL,
  `reference_type` varchar(30) DEFAULT NULL,
  `reference_id` int(11) DEFAULT NULL,
  `created_by` int(11) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `document_number` (`document_number`),
  UNIQUE KEY `uq_stock_documents_reference` (`reference_type`,`reference_id`),
  KEY `warehouse_id` (`warehouse_id`),
  KEY `partner_id` (`partner_id`),
  KEY `created_by` (`created_by`),
  CONSTRAINT `stock_documents_ibfk_1` FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses` (`id`),
  CONSTRAINT `stock_documents_ibfk_2` FOREIGN KEY (`partner_id`) REFERENCES `partners` (`id`) ON DELETE SET NULL,
  CONSTRAINT `stock_documents_ibfk_3` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `stock_documents`
--

LOCK TABLES `stock_documents` WRITE;
/*!40000 ALTER TABLE `stock_documents` DISABLE KEYS */;
/*!40000 ALTER TABLE `stock_documents` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `stock_movement_items`
--

DROP TABLE IF EXISTS `stock_movement_items`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `stock_movement_items` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `movement_id` int(11) NOT NULL,
  `product_id` int(11) DEFAULT NULL,
  `product_name` varchar(255) NOT NULL,
  `quantity` decimal(12,3) NOT NULL,
  `unit_price` decimal(10,2) DEFAULT 0.00,
  `total` decimal(10,2) DEFAULT 0.00,
  PRIMARY KEY (`id`),
  KEY `idx_movement_items_movement` (`movement_id`),
  KEY `fk_movement_items_product` (`product_id`),
  CONSTRAINT `fk_movement_items_movement` FOREIGN KEY (`movement_id`) REFERENCES `stock_movements` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_movement_items_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=141 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `stock_movement_items`
--

LOCK TABLES `stock_movement_items` WRITE;
/*!40000 ALTER TABLE `stock_movement_items` DISABLE KEYS */;
INSERT INTO `stock_movement_items` VALUES (1,1,6,'جبنة رومي 250g',1.000,45.00,45.00),(2,1,5,'خبز توست',1.000,18.00,18.00),(3,1,7,'سكر 1kg',1.000,35.00,35.00),(4,2,5,'خبز توست',1.000,18.00,18.00),(5,2,6,'جبنة رومي 250g',1.000,45.00,45.00),(6,3,6,'جبنة رومي 250g',1.000,45.00,45.00),(7,3,5,'خبز توست',1.000,18.00,18.00),(8,3,4,'لبن كامل الدسم',1.000,22.00,22.00),(9,3,7,'سكر 1kg',1.000,35.00,35.00),(10,4,6,'جبنة رومي 250g',1.000,45.00,45.00),(11,4,5,'خبز توست',1.000,18.00,18.00),(12,4,4,'لبن كامل الدسم',1.000,22.00,22.00),(13,4,7,'سكر 1kg',1.000,35.00,35.00),(14,5,6,'جبنة رومي 250g',1.000,45.00,45.00),(15,5,5,'خبز توست',1.000,18.00,18.00),(16,5,4,'لبن كامل الدسم',1.000,22.00,22.00),(17,5,7,'سكر 1kg',2.000,35.00,70.00),(18,6,6,'جبنة رومي 250g',1.000,45.00,45.00),(19,6,5,'خبز توست',1.000,18.00,18.00),(20,6,7,'سكر 1kg',1.000,35.00,35.00),(21,7,6,'جبنة رومي 250g',1.000,45.00,45.00),(22,7,5,'خبز توست',1.000,18.00,18.00),(23,7,7,'سكر 1kg',2.000,35.00,70.00),(24,8,6,'جبنة رومي 250g',1.000,45.00,45.00),(25,8,5,'خبز توست',1.000,18.00,18.00),(26,8,7,'سكر 1kg',2.000,35.00,70.00),(27,9,6,'جبنة رومي 250g',1.000,45.00,45.00),(28,9,5,'خبز توست',1.000,18.00,18.00),(29,9,7,'سكر 1kg',1.000,35.00,35.00),(30,10,6,'جبنة رومي 250g',2.000,45.00,90.00),(31,10,7,'سكر 1kg',2.000,35.00,70.00),(32,11,8,'شاي أحمر 100ظرف',1.000,28.00,28.00),(33,11,4,'لبن كامل الدسم',1.000,22.00,22.00),(34,11,12,'TestUIProduct',1.000,12.50,12.50),(35,12,6,'جبنة رومي 250g',1.000,45.00,45.00),(36,12,12,'TestUIProduct',1.000,12.50,12.50),(37,12,8,'شاي أحمر 100ظرف',1.000,28.00,28.00),(38,13,12,'TestUIProduct',1.000,12.50,12.50),(39,13,5,'خبز توست',1.000,18.00,18.00),(40,13,7,'سكر 1kg',1.000,35.00,35.00),(41,13,6,'جبنة رومي 250g',1.000,45.00,45.00),(42,14,8,'شاي أحمر 100ظرف',1.000,28.00,28.00),(43,14,4,'لبن كامل الدسم',1.000,22.00,22.00),(44,14,9,'نسكافيه صغير',1.000,55.00,55.00),(45,14,1,'مياه معدنية 600ml',1.000,5.00,5.00),(46,15,2,'عصير برتقال 250ml',1.000,8.50,8.50),(47,15,3,'شيبسي كبير',1.000,15.00,15.00),(48,15,10,'بيبسي علبة',1.000,12.00,12.00),(49,16,9,'نسكافيه صغير',1.000,55.00,55.00),(50,16,8,'شاي أحمر 100ظرف',1.000,28.00,28.00),(51,16,5,'خبز توست',1.000,18.00,18.00),(52,16,1,'مياه معدنية 600ml',1.000,5.00,5.00),(59,23,4,'لبن كامل الدسم',1.000,22.00,22.00),(60,23,8,'شاي أحمر 100ظرف',1.000,28.00,28.00),(61,23,5,'خبز توست',1.000,18.00,18.00),(62,24,5,'خبز توست',1.000,18.00,18.00),(63,24,8,'شاي أحمر 100ظرف',1.000,28.00,28.00),(64,24,7,'سكر 1kg',4.000,35.00,140.00),(65,25,13,'مكرونه الملكه',3.000,70.00,210.00),(66,26,7,'Test Product',2.000,35.00,70.00),(67,27,7,'Test Product',2.000,35.00,70.00),(68,28,7,'Test Product',1.000,35.00,35.00),(69,29,7,'Test Product',1.000,35.00,35.00),(70,30,7,'سكر 1kg',2.000,35.00,70.00),(71,31,7,'سكر 1kg',2.000,35.00,70.00),(72,32,7,'سكر 1kg',2.000,35.00,70.00),(73,32,2,'عصير برتقال 250ml',3.000,8.50,25.50),(74,33,10,'بيبسي علبة',1.000,12.00,12.00),(75,33,3,'شيبسي كبير',1.000,15.00,15.00),(76,33,13,'مكرونه الملكه',1.000,70.00,70.00),(77,34,7,'سكر 1kg',2.000,35.00,70.00),(78,34,2,'عصير برتقال 250ml',3.000,8.50,25.50),(79,35,4,'لبن كامل الدسم',1.000,22.00,22.00),(80,35,3,'شيبسي كبير',1.000,15.00,15.00),(81,35,13,'مكرونه الملكه',1.000,70.00,70.00),(82,36,8,'شاي أحمر 100ظرف',1.000,28.00,28.00),(83,36,2,'عصير برتقال 250ml',1.000,8.50,8.50),(84,37,9,'نسكافيه صغير',1.000,55.00,55.00),(85,37,1,'مياه معدنية 600ml',1.000,5.00,5.00),(86,38,4,'لبن كامل الدسم',1.000,22.00,22.00),(87,38,3,'شيبسي كبير',1.000,15.00,15.00),(88,39,9,'نسكافيه صغير',1.000,55.00,55.00),(89,39,1,'مياه معدنية 600ml',1.000,5.00,5.00),(90,40,8,'شاي أحمر 100ظرف',1.000,28.00,28.00),(91,40,2,'عصير برتقال 250ml',1.000,8.50,8.50),(92,41,10,'بيبسي علبة',1.000,12.00,12.00),(93,41,3,'شيبسي كبير',1.000,15.00,15.00),(94,41,13,'مكرونه الملكه',1.000,70.00,70.00),(95,42,7,'سكر 1kg',1.000,35.00,35.00),(96,42,6,'جبنة رومي 250g',1.000,45.00,45.00),(97,42,5,'خبز توست',1.000,18.00,18.00),(98,43,13,'مكرونه الملكه',1.000,70.00,70.00),(99,43,4,'لبن كامل الدسم',1.000,22.00,22.00),(100,43,8,'شاي أحمر 100ظرف',1.000,28.00,28.00),(107,50,7,'سكر 1kg',1.000,35.00,35.00),(108,50,6,'جبنة رومي 250g',1.000,45.00,45.00),(109,50,5,'خبز توست',1.000,18.00,18.00),(110,51,4,'لبن كامل الدسم',1.000,22.00,22.00),(111,51,2,'عصير برتقال 250ml',1.000,8.50,8.50),(112,51,8,'شاي أحمر 100ظرف',1.000,28.00,28.00),(113,51,10,'بيبسي علبة',1.000,12.00,12.00),(114,52,13,'مكرونه الملكه',1.000,70.00,70.00),(115,52,4,'لبن كامل الدسم',2.000,22.00,44.00),(116,52,9,'نسكافيه صغير',1.000,55.00,55.00),(125,59,7,'سكر 1kg',1.000,35.00,35.00),(126,59,4,'لبن كامل الدسم',1.000,22.00,22.00),(127,59,6,'جبنة رومي 250g',1.000,45.00,45.00),(128,59,10,'بيبسي علبة',1.000,12.00,12.00),(129,60,2,'عصير برتقال 250ml',1.000,8.50,8.50),(130,60,9,'نسكافيه صغير',1.000,55.00,55.00),(131,60,1,'مياه معدنية 600ml',1.000,5.00,5.00),(132,61,13,'مكرونه الملكه',1.000,70.00,70.00),(133,61,8,'شاي أحمر 100ظرف',1.000,28.00,28.00),(134,62,4,'لبن كامل الدسم',1.000,22.00,22.00),(135,62,2,'عصير برتقال 250ml',1.000,8.50,8.50),(136,62,7,'سكر 1kg',1.000,35.00,35.00),(137,63,4,'لبن كامل الدسم',1.000,22.00,22.00),(138,63,2,'عصير برتقال 250ml',1.000,8.50,8.50),(139,64,7,'سكر 1kg',1.000,35.00,35.00),(140,64,8,'شاي أحمر 100ظرف',1.000,28.00,28.00);
/*!40000 ALTER TABLE `stock_movement_items` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `stock_movements`
--

DROP TABLE IF EXISTS `stock_movements`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `stock_movements` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `type` enum('purchase','return_to_supplier','adjustment','sale','sale_reversal') NOT NULL,
  `document_number` varchar(50) DEFAULT NULL,
  `invoice_id` int(11) DEFAULT NULL,
  `supplier_name` varchar(255) DEFAULT NULL,
  `paid_amount` decimal(12,2) NOT NULL DEFAULT 0.00,
  `notes` text DEFAULT NULL,
  `created_by` int(11) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_stock_movements_type` (`type`),
  KEY `idx_stock_movements_date` (`created_at`),
  KEY `idx_stock_movements_invoice` (`invoice_id`)
) ENGINE=InnoDB AUTO_INCREMENT=65 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `stock_movements`
--

LOCK TABLES `stock_movements` WRITE;
/*!40000 ALTER TABLE `stock_movements` DISABLE KEYS */;
INSERT INTO `stock_movements` VALUES (1,'sale','INV-1',1,NULL,0.00,'فاتورة مبيعات INV-20261121-254320',1,'2026-11-21 12:14:14'),(2,'sale','INV-2',2,NULL,0.00,'فاتورة مبيعات INV-20261121-649123',1,'2026-11-21 12:37:29'),(3,'sale','INV-3',3,NULL,0.00,'فاتورة مبيعات INV-20261122-279744',1,'2026-11-22 06:34:39'),(4,'sale_reversal','INV-3',3,NULL,0.00,'إلغاء أصناف قديمة - فاتورة INV-20261122-279744',1,'2026-11-26 07:46:49'),(5,'sale','INV-3',3,NULL,0.00,'تحديث فاتورة INV-20261122-279744',1,'2026-11-26 07:46:49'),(6,'sale_reversal','INV-1',1,NULL,0.00,'إلغاء أصناف قديمة - فاتورة INV-20261121-254320',1,'2026-11-26 07:47:21'),(7,'sale','INV-1',1,NULL,0.00,'تحديث فاتورة INV-20261121-254320',1,'2026-11-26 07:47:21'),(8,'sale_reversal','INV-1',1,NULL,0.00,'إلغاء أصناف قديمة - فاتورة INV-20261121-254320',1,'2026-11-26 07:53:30'),(9,'sale','INV-1',1,NULL,0.00,'تحديث فاتورة INV-20261121-254320',1,'2026-11-26 07:53:30'),(10,'sale','INV-4',4,NULL,0.00,'فاتورة مبيعات INV-20261126-146310',1,'2026-11-26 11:22:26'),(11,'sale','INV-5',5,NULL,0.00,'فاتورة مبيعات INV-20261126-361932',1,'2026-11-26 19:29:21'),(12,'sale','INV-6',6,NULL,0.00,'فاتورة مبيعات INV-20261129-746946',1,'2026-11-29 18:59:06'),(13,'sale','INV-7',7,NULL,0.00,'فاتورة مبيعات INV-20261201-961251',2,'2026-12-01 13:49:21'),(14,'sale','INV-8',8,NULL,0.00,'فاتورة مبيعات INV-20261201-485227',2,'2026-12-01 13:58:05'),(15,'sale','INV-9',9,NULL,0.00,'فاتورة مبيعات INV-20261201-737066',2,'2026-12-01 14:02:17'),(16,'sale','INV-10',10,NULL,0.00,'فاتورة مبيعات INV-20261202-197599',1,'2026-12-02 11:16:37'),(23,'sale','INV-14',14,NULL,0.00,'فاتورة مبيعات INV-20261204-371849',1,'2026-12-04 18:19:31'),(24,'sale','INV-15',15,NULL,0.00,'فاتورة مبيعات INV-20261204-943469',1,'2026-12-04 19:02:23'),(25,'sale','INV-16',16,NULL,0.00,'فاتورة مبيعات INV-20261204-513018',1,'2026-12-04 19:11:53'),(26,'sale','INV-17',17,NULL,0.00,'فاتورة مبيعات DEL-20261204-972816',1,'2026-12-04 22:39:32'),(27,'sale_reversal','INV-17',17,NULL,0.00,'حذف فاتورة DEL-20261204-972816',1,'2026-12-04 22:39:32'),(28,'sale','INV-18',18,NULL,0.00,'فاتورة مبيعات DEL-20261204-981768',1,'2026-12-04 22:39:41'),(29,'sale_reversal','INV-18',18,NULL,0.00,'حذف فاتورة DEL-20261204-981768',1,'2026-12-04 22:39:41'),(30,'sale','INV-19',19,NULL,0.00,'فاتورة مبيعات DEL-20261204-010585',1,'2026-12-04 22:40:10'),(31,'sale_reversal','INV-19',19,NULL,0.00,'حذف فاتورة DEL-20261204-010585',1,'2026-12-04 22:40:30'),(32,'sale','INV-20',20,NULL,0.00,'فاتورة مبيعات DEL-20261204-058324',1,'2026-12-04 22:40:58'),(33,'sale','INV-21',21,NULL,0.00,'فاتورة مبيعات DEL-20261204-104821',1,'2026-12-04 22:41:44'),(34,'sale_reversal','INV-20',20,NULL,0.00,'حذف فاتورة DEL-20261204-058324',1,'2026-12-04 22:41:59'),(35,'sale','INV-22',22,NULL,0.00,'فاتورة مبيعات DEL-20261204-204625',1,'2026-12-04 23:00:04'),(36,'sale','INV-24',24,NULL,0.00,'فاتورة مبيعات DEL-20261204-342006',1,'2026-12-04 23:02:22'),(37,'sale','INV-25',25,NULL,0.00,'فاتورة مبيعات DEL-20261205-380696',1,'2026-12-05 00:26:20'),(38,'sale','INV-26',26,NULL,0.00,'فاتورة مبيعات DEL-20261205-702773',1,'2026-12-05 00:31:42'),(39,'sale_reversal','INV-25',25,NULL,0.00,'حذف فاتورة DEL-20261205-380696',1,'2026-12-05 00:36:30'),(40,'sale_reversal','INV-24',24,NULL,0.00,'حذف فاتورة DEL-20261204-342006',1,'2026-12-05 00:36:33'),(41,'sale_reversal','INV-21',21,NULL,0.00,'حذف فاتورة DEL-20261204-104821',1,'2026-12-05 00:36:36'),(42,'sale','INV-27',27,NULL,0.00,'فاتورة مبيعات INV-20261205-431048',1,'2026-12-05 10:10:31'),(43,'sale','INV-28',28,NULL,0.00,'فاتورة مبيعات INV-20261205-523485',1,'2026-12-05 10:12:03'),(50,'sale','INV-31',31,NULL,0.00,'فاتورة مبيعات INV-20261205-164435',1,'2026-12-05 18:42:44'),(51,'sale','INV-32',32,NULL,0.00,'فاتورة مبيعات INV-20261205-666704',1,'2026-12-05 19:07:46'),(52,'sale','INV-33',33,NULL,0.00,'فاتورة مبيعات INV-20261205-795660',1,'2026-12-05 19:09:55'),(59,'sale','INV-36',36,NULL,0.00,'فاتورة مبيعات INV-20261205-875188',1,'2026-12-05 20:51:15'),(60,'sale','INV-37',37,NULL,0.00,'فاتورة مبيعات INV-20261205-928922',1,'2026-12-05 20:52:08'),(61,'sale','INV-38',38,NULL,0.00,'فاتورة مبيعات INV-20261205-723117',1,'2026-12-05 21:05:23'),(62,'sale','INV-39',39,NULL,0.00,'فاتورة مبيعات DEL-20261205-797783',1,'2026-12-05 21:06:37'),(63,'sale_reversal','INV-39',39,NULL,0.00,'مرتجع أصناف من طلب دليفرى DEL-20261205-797783',1,'2026-12-05 21:07:31'),(64,'sale','INV-40',40,NULL,0.00,'فاتورة مبيعات INV-20261205-682788',1,'2026-12-05 22:44:42');
/*!40000 ALTER TABLE `stock_movements` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `suppliers`
--

DROP TABLE IF EXISTS `suppliers`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `suppliers` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `name` varchar(150) NOT NULL,
  `phone` varchar(50) DEFAULT NULL,
  `phone2` varchar(50) DEFAULT NULL,
  `address` varchar(255) DEFAULT NULL,
  `tax_number` varchar(100) DEFAULT NULL,
  `notes` text DEFAULT NULL,
  `active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `suppliers`
--

LOCK TABLES `suppliers` WRITE;
/*!40000 ALTER TABLE `suppliers` DISABLE KEYS */;
INSERT INTO `suppliers` VALUES (1,'محمد على السيد','010326549879','012365498522','28 ش محمد الدغيدى متفرع من حسن التهامى البساتين','321654987','لا حاجه',1,'2026-11-29 17:53:54','2026-11-29 17:53:54');
/*!40000 ALTER TABLE `suppliers` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `users`
--

DROP TABLE IF EXISTS `users`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `users` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `username` varchar(50) NOT NULL,
  `password` varchar(255) NOT NULL,
  `full_name` varchar(100) DEFAULT NULL,
  `role` enum('admin','cashier') DEFAULT 'cashier',
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `username` (`username`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `users`
--

LOCK TABLES `users` WRITE;
/*!40000 ALTER TABLE `users` DISABLE KEYS */;
INSERT INTO `users` VALUES (1,'admin','$2a$10$exigmF2pcJrdn53f7R.DG.m5p9DZjT8b87cBWcnSFnNqwTsNlRFP2','المدير','admin','2026-11-21 12:11:18'),(2,'ahmed','$2a$10$WxU3SDGSoFZmQOwIwhiPN.nzpi.0VZojGn2ycRl0LMgREMXyjkZuO','احمد سيد محمد','cashier','2026-11-26 21:57:54'),(3,'heba','$2a$10$v9mye5GEiU8SRldyk3GEAunxK8bIREzujDjOwm0CjQDZtW//JP64W','heba heeesho','cashier','2026-12-01 11:34:50');
/*!40000 ALTER TABLE `users` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `warehouse_stock`
--

DROP TABLE IF EXISTS `warehouse_stock`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `warehouse_stock` (
  `warehouse_id` int(11) NOT NULL,
  `product_id` int(11) NOT NULL,
  `quantity` decimal(12,3) NOT NULL DEFAULT 0.000,
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`warehouse_id`,`product_id`),
  KEY `product_id` (`product_id`),
  CONSTRAINT `warehouse_stock_ibfk_1` FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses` (`id`) ON DELETE CASCADE,
  CONSTRAINT `warehouse_stock_ibfk_2` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `warehouse_stock`
--

LOCK TABLES `warehouse_stock` WRITE;
/*!40000 ALTER TABLE `warehouse_stock` DISABLE KEYS */;
INSERT INTO `warehouse_stock` VALUES (1,1,100.000,'2026-11-21 11:45:56'),(1,2,50.000,'2026-11-21 11:45:56'),(1,3,30.000,'2026-11-21 11:45:56'),(1,4,20.000,'2026-11-21 11:45:56'),(1,5,15.000,'2026-11-21 11:45:56'),(1,6,10.000,'2026-11-21 11:45:56'),(1,7,25.000,'2026-11-21 11:45:56'),(1,8,18.000,'2026-11-21 11:45:56'),(1,9,12.000,'2026-11-21 11:45:56'),(1,10,60.000,'2026-11-21 11:45:56');
/*!40000 ALTER TABLE `warehouse_stock` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `warehouses`
--

DROP TABLE IF EXISTS `warehouses`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `warehouses` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `name` varchar(120) NOT NULL,
  `code` varchar(40) NOT NULL,
  `location` varchar(255) DEFAULT NULL,
  `notes` text DEFAULT NULL,
  `is_primary` tinyint(1) NOT NULL DEFAULT 0,
  `active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `code` (`code`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `warehouses`
--

LOCK TABLES `warehouses` WRITE;
/*!40000 ALTER TABLE `warehouses` DISABLE KEYS */;
INSERT INTO `warehouses` VALUES (1,'المخزن الرئيسي','MAIN','الفرع الرئيسي','تم إنشاؤه تلقائيًا',1,1,'2026-11-21 11:45:56','2026-11-21 11:45:56');
/*!40000 ALTER TABLE `warehouses` ENABLE KEYS */;
UNLOCK TABLES;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-06  1:30:29
