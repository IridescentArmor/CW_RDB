-- MySQL dump 10.13  Distrib 8.0.45, for Win64 (x86_64)
--
-- Host: 127.0.0.1    Database: aircarrier_refactored
-- ------------------------------------------------------
-- Server version	8.0.45

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Current Database: `aircarrier_refactored`
--

CREATE DATABASE /*!32312 IF NOT EXISTS*/ `aircarrier_refactored` /*!40100 DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci */ /*!80016 DEFAULT ENCRYPTION='N' */;

USE `aircarrier_refactored`;

--
-- Table structure for table `aircraft`
--

DROP TABLE IF EXISTS `aircraft`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `aircraft` (
  `Id` int NOT NULL AUTO_INCREMENT,
  `TypeId` int NOT NULL,
  `BaseAirportId` int NOT NULL,
  `RegistrationNumber` varchar(20) NOT NULL,
  `PayloadTonnes` decimal(8,3) NOT NULL,
  `CargoVolumeM3` decimal(10,3) NOT NULL,
  `FlightRangeKm` decimal(9,2) NOT NULL,
  `CostPerTonneKm` decimal(12,4) NOT NULL,
  `EntryIntoServiceDate` date NOT NULL,
  `Status` enum('FREE','RESERVED','LOADING','IN_FLIGHT','UNLOADING','MAINTENANCE') NOT NULL,
  PRIMARY KEY (`Id`),
  UNIQUE KEY `RegistrationNumber` (`RegistrationNumber`),
  KEY `TypeId` (`TypeId`),
  KEY `BaseAirportId` (`BaseAirportId`),
  CONSTRAINT `aircraft_ibfk_1` FOREIGN KEY (`TypeId`) REFERENCES `aircrafttype` (`Id`),
  CONSTRAINT `aircraft_ibfk_2` FOREIGN KEY (`BaseAirportId`) REFERENCES `airport` (`Id`),
  CONSTRAINT `aircraft_chk_1` CHECK (((`PayloadTonnes` > 0) and (`CargoVolumeM3` > 0) and (`FlightRangeKm` > 0) and (`CostPerTonneKm` > 0))),
  CONSTRAINT `aircraft_chk_2` CHECK ((cast(`RegistrationNumber` as char charset binary) = cast(upper(`RegistrationNumber`) as char charset binary))),
  CONSTRAINT `aircraft_chk_3` CHECK ((char_length(trim(`RegistrationNumber`)) > 0))
) ENGINE=InnoDB AUTO_INCREMENT=17 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_0900_ai_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `trg_aircraft_type_insert` BEFORE INSERT ON `aircraft` FOR EACH ROW BEGIN

    IF NOT EXISTS (
        SELECT 1
        FROM AircraftType
        WHERE Id = NEW.TypeId
        AND ParentTypeId IS NOT NULL
    ) THEN

        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT =
            'Необхідно обрати конкретну модель літака, а не категорію';

    END IF;

END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_0900_ai_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `trg_aircraft_protect_update` BEFORE UPDATE ON `aircraft` FOR EACH ROW BEGIN
    IF EXISTS (
        SELECT 1
        FROM Flight
        WHERE AircraftId = OLD.Id
        AND Status IN (
            'LOADING',
            'IN_FLIGHT',
            'UNLOADING'
        )
    ) THEN

        IF NEW.TypeId <> OLD.TypeId
        OR NEW.RegistrationNumber <> OLD.RegistrationNumber
        OR NEW.BaseAirportId <> OLD.BaseAirportId
        OR NEW.PayloadTonnes <> OLD.PayloadTonnes
        OR NEW.CargoVolumeM3 <> OLD.CargoVolumeM3
        OR NEW.FlightRangeKm <> OLD.FlightRangeKm
        OR NEW.CostPerTonneKm <> OLD.CostPerTonneKm
        OR NEW.EntryIntoServiceDate <> OLD.EntryIntoServiceDate
        THEN
            SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT =
                'Неможливо редагувати літак під час виконання рейсу';
        END IF;

    END IF;
END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_0900_ai_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `trg_aircraft_type_update` BEFORE UPDATE ON `aircraft` FOR EACH ROW BEGIN

    IF NOT EXISTS (
        SELECT 1
        FROM AircraftType
        WHERE Id = NEW.TypeId
        AND ParentTypeId IS NOT NULL
    ) THEN

        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT =
            'Необхідно обрати конкретну модель літака, а не категорію';

    END IF;

END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_0900_ai_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `trg_aircraft_maintenance_guard` BEFORE UPDATE ON `aircraft` FOR EACH ROW BEGIN

    IF NEW.Status <> 'MAINTENANCE'
    AND EXISTS (
        SELECT 1
        FROM AircraftMaintenance
        WHERE AircraftId = OLD.Id
        AND Status = 'IN_PROGRESS'
    ) THEN

        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT =
            'Спочатку завершіть технічне обслуговування літака';

    END IF;

END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;

--
-- Table structure for table `aircraftmaintenance`
--

DROP TABLE IF EXISTS `aircraftmaintenance`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `aircraftmaintenance` (
  `Id` int NOT NULL AUTO_INCREMENT,
  `AircraftId` int NOT NULL,
  `StartAt` datetime NOT NULL,
  `EndAt` datetime NOT NULL,
  `Status` enum('PLANNED','IN_PROGRESS','COMPLETED','CANCELLED') NOT NULL DEFAULT 'PLANNED',
  `Description` varchar(500) DEFAULT NULL,
  PRIMARY KEY (`Id`),
  KEY `ix_maintenance_aircraft` (`AircraftId`,`StartAt`,`EndAt`),
  CONSTRAINT `aircraftmaintenance_ibfk_1` FOREIGN KEY (`AircraftId`) REFERENCES `aircraft` (`Id`),
  CONSTRAINT `aircraftmaintenance_chk_1` CHECK ((`EndAt` > `StartAt`))
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_0900_ai_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `trg_maintenance_insert` BEFORE INSERT ON `aircraftmaintenance` FOR EACH ROW BEGIN

    DECLARE v_AircraftId INT DEFAULT NULL;

    SELECT Id
    INTO v_AircraftId
    FROM Aircraft
    WHERE Id = NEW.AircraftId
    FOR UPDATE;

    IF v_AircraftId IS NULL THEN

        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT =
            'Літальний апарат не знайдено';

    END IF;


    IF NEW.Status <> 'PLANNED' THEN

        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT =
            'Нове обслуговування повинно бути запланованим';

    END IF;


    IF NEW.EndAt <= NEW.StartAt THEN

        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT =
            'Некоректний період обслуговування';

    END IF;


    IF NEW.EndAt <= UTC_TIMESTAMP() THEN

        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT =
            'Час завершення повинен бути в майбутньому';

    END IF;


    -- Проверка пересечения с рейсами

    IF EXISTS (
        SELECT 1
        FROM Flight
        WHERE AircraftId = NEW.AircraftId
        AND Status NOT IN (
            'COMPLETED',
            'CANCELLED'
        )
        AND ScheduledDeparture < NEW.EndAt
        AND ScheduledArrival > NEW.StartAt
    ) THEN

        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT =
            'Обслуговування перетинається із запланованим рейсом';

    END IF;


    -- Проверка пересечения с другим обслуживанием

    IF EXISTS (
        SELECT 1
        FROM AircraftMaintenance
        WHERE AircraftId = NEW.AircraftId
        AND Status IN (
            'PLANNED',
            'IN_PROGRESS'
        )
        AND StartAt < NEW.EndAt
        AND EndAt > NEW.StartAt
    ) THEN

        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT =
            'На цей період вже заплановано обслуговування';

    END IF;

END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;

--
-- Table structure for table `aircrafttype`
--

DROP TABLE IF EXISTS `aircrafttype`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `aircrafttype` (
  `Id` int NOT NULL AUTO_INCREMENT,
  `Name` varchar(100) NOT NULL,
  `Description` varchar(500) DEFAULT NULL,
  `ParentTypeId` int DEFAULT NULL,
  PRIMARY KEY (`Id`),
  KEY `ParentTypeId` (`ParentTypeId`),
  CONSTRAINT `aircrafttype_ibfk_1` FOREIGN KEY (`ParentTypeId`) REFERENCES `aircrafttype` (`Id`),
  CONSTRAINT `aircrafttype_chk_1` CHECK ((char_length(trim(`Name`)) > 0))
) ENGINE=InnoDB AUTO_INCREMENT=30 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_0900_ai_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `trg_aircrafttype_insert` BEFORE INSERT ON `aircrafttype` FOR EACH ROW BEGIN

    IF NEW.ParentTypeId IS NOT NULL THEN

        IF NOT EXISTS (
            SELECT 1
            FROM AircraftType
            WHERE Id = NEW.ParentTypeId
            AND ParentTypeId IS NULL
        ) THEN

            SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT =
                'Батьківським типом може бути лише категорія';

        END IF;

    END IF;

END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_0900_ai_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `trg_aircrafttype_update` BEFORE UPDATE ON `aircrafttype` FOR EACH ROW BEGIN

    IF NEW.ParentTypeId IS NOT NULL THEN

        IF NEW.ParentTypeId = OLD.Id THEN

            SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT =
                'Тип не може бути батьківським для самого себе';

        END IF;


        IF NOT EXISTS (
            SELECT 1
            FROM AircraftType
            WHERE Id = NEW.ParentTypeId
            AND ParentTypeId IS NULL
        ) THEN

            SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT =
                'Батьківським типом може бути лише категорія';

        END IF;


        IF EXISTS (
            SELECT 1
            FROM AircraftType
            WHERE ParentTypeId = OLD.Id
        ) THEN

            SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT =
                'Категорія містить моделі літаків';

        END IF;

    ELSE

        IF EXISTS (
            SELECT 1
            FROM Aircraft
            WHERE TypeId = OLD.Id
        ) THEN

            SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT =
                'Ця модель вже використовується літальними апаратами';

        END IF;

    END IF;

END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;

--
-- Table structure for table `airport`
--

DROP TABLE IF EXISTS `airport`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `airport` (
  `Id` int NOT NULL AUTO_INCREMENT,
  `Name` varchar(150) NOT NULL,
  `IcaoCode` char(4) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `IataCode` char(3) CHARACTER SET ascii COLLATE ascii_bin DEFAULT NULL,
  `City` varchar(100) NOT NULL,
  `Country` varchar(100) NOT NULL,
  `Latitude` decimal(9,6) DEFAULT NULL,
  `Longitude` decimal(9,6) DEFAULT NULL,
  PRIMARY KEY (`Id`),
  UNIQUE KEY `IcaoCode` (`IcaoCode`),
  UNIQUE KEY `uq_airport_iata` (`IataCode`),
  CONSTRAINT `airport_chk_1` CHECK (regexp_like(`IcaoCode`,_ascii'^[A-Z]{4}$',_utf8mb4'c')),
  CONSTRAINT `airport_chk_2` CHECK ((char_length(trim(`Name`)) > 0)),
  CONSTRAINT `airport_chk_3` CHECK ((char_length(trim(`City`)) > 0)),
  CONSTRAINT `airport_chk_4` CHECK ((char_length(trim(`Country`)) > 0))
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `cargo`
--

DROP TABLE IF EXISTS `cargo`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `cargo` (
  `Id` int NOT NULL AUTO_INCREMENT,
  `RequestId` int NOT NULL,
  `Name` varchar(200) NOT NULL,
  `WeightTonnes` decimal(8,3) NOT NULL,
  `VolumeM3` decimal(10,3) NOT NULL,
  `DeliveryDeadline` datetime NOT NULL,
  `Status` enum('WAITING_LOADING','IN_FLIGHT','WAITING_UNLOADING','WAITING_CUSTOMER','DELIVERED') NOT NULL DEFAULT 'WAITING_LOADING',
  `DepartureAirportId` int NOT NULL,
  `ArrivalAirportId` int NOT NULL,
  PRIMARY KEY (`Id`),
  KEY `RequestId` (`RequestId`),
  KEY `DepartureAirportId` (`DepartureAirportId`),
  KEY `ArrivalAirportId` (`ArrivalAirportId`),
  KEY `ix_cargo_deadline` (`Status`,`DeliveryDeadline`),
  KEY `ix_cargo_delivery` (`DeliveryDeadline`),
  CONSTRAINT `cargo_ibfk_1` FOREIGN KEY (`RequestId`) REFERENCES `transportrequest` (`Id`),
  CONSTRAINT `cargo_ibfk_2` FOREIGN KEY (`DepartureAirportId`) REFERENCES `airport` (`Id`),
  CONSTRAINT `cargo_ibfk_3` FOREIGN KEY (`ArrivalAirportId`) REFERENCES `airport` (`Id`),
  CONSTRAINT `cargo_chk_1` CHECK (((`WeightTonnes` > 0) and (`VolumeM3` > 0))),
  CONSTRAINT `cargo_chk_2` CHECK ((`DepartureAirportId` <> `ArrivalAirportId`)),
  CONSTRAINT `cargo_chk_3` CHECK ((char_length(trim(`Name`)) > 0))
) ENGINE=InnoDB AUTO_INCREMENT=12 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_0900_ai_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `trg_cargo_request_insert` BEFORE INSERT ON `cargo` FOR EACH ROW BEGIN

    DECLARE request_status VARCHAR(20) DEFAULT NULL;

    SELECT Status
    INTO request_status
    FROM TransportRequest
    WHERE Id = NEW.RequestId
    FOR UPDATE;

    IF request_status IS NULL
       OR request_status NOT IN ('NEW', 'CONFIRMED')
    THEN

        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT =
            'Неможливо додати вантаж до цієї заявки';

    END IF;

    IF NEW.Status <> 'WAITING_LOADING' THEN

        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT =
            'Новий вантаж повинен очікувати завантаження';

    END IF;

END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_0900_ai_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `Cargo_AU` AFTER UPDATE ON `cargo` FOR EACH ROW BEGIN
    IF OLD.WeightTonnes <> NEW.WeightTonnes
       OR OLD.VolumeM3 <> NEW.VolumeM3 THEN
        UPDATE Flight f
        JOIN FlightCargo fc ON fc.FlightId = f.Id
        SET f.TotalWeightTonnes = f.TotalWeightTonnes
                                  - OLD.WeightTonnes + NEW.WeightTonnes,
            f.TotalVolumeM3 = f.TotalVolumeM3
                              - OLD.VolumeM3 + NEW.VolumeM3
        WHERE fc.CargoId = NEW.Id;
    END IF;
END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;

--
-- Table structure for table `cargo_pt`
--

DROP TABLE IF EXISTS `cargo_pt`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `cargo_pt` (
  `Id` int NOT NULL AUTO_INCREMENT,
  `RequestId` int NOT NULL,
  `Name` varchar(200) NOT NULL,
  `WeightTonnes` decimal(8,3) NOT NULL,
  `VolumeM3` decimal(10,3) NOT NULL,
  `DeliveryDeadline` datetime NOT NULL,
  `Status` enum('WAITING_LOADING','IN_FLIGHT','WAITING_UNLOADING','WAITING_CUSTOMER','DELIVERED') NOT NULL DEFAULT 'WAITING_LOADING',
  `DepartureAirportId` int NOT NULL,
  `ArrivalAirportId` int NOT NULL,
  PRIMARY KEY (`Id`),
  KEY `RequestId` (`RequestId`),
  KEY `DepartureAirportId` (`DepartureAirportId`),
  KEY `ArrivalAirportId` (`ArrivalAirportId`),
  KEY `ix_cargo_deadline` (`Status`,`DeliveryDeadline`),
  CONSTRAINT `cargo_pt_chk_1` CHECK (((`WeightTonnes` > 0) and (`VolumeM3` > 0))),
  CONSTRAINT `cargo_pt_chk_2` CHECK ((`DepartureAirportId` <> `ArrivalAirportId`)),
  CONSTRAINT `cargo_pt_chk_3` CHECK ((char_length(trim(`Name`)) > 0))
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
/*!50100 PARTITION BY RANGE (`Id`)
(PARTITION p0 VALUES LESS THAN (7001) ENGINE = InnoDB,
 PARTITION p1 VALUES LESS THAN (14001) ENGINE = InnoDB,
 PARTITION p2 VALUES LESS THAN MAXVALUE ENGINE = InnoDB) */;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `cargocategory`
--

DROP TABLE IF EXISTS `cargocategory`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `cargocategory` (
  `Id` int NOT NULL AUTO_INCREMENT,
  `Name` varchar(100) NOT NULL,
  `Description` varchar(500) DEFAULT NULL,
  `ParentCategoryId` int DEFAULT NULL,
  PRIMARY KEY (`Id`),
  KEY `ParentCategoryId` (`ParentCategoryId`),
  CONSTRAINT `cargocategory_ibfk_1` FOREIGN KEY (`ParentCategoryId`) REFERENCES `cargocategory` (`Id`),
  CONSTRAINT `cargocategory_chk_1` CHECK ((char_length(trim(`Name`)) > 0))
) ENGINE=InnoDB AUTO_INCREMENT=8 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_0900_ai_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `trg_cargocategory_insert` BEFORE INSERT ON `cargocategory` FOR EACH ROW BEGIN

    IF NEW.ParentCategoryId IS NOT NULL THEN

        IF NOT EXISTS (
            SELECT 1
            FROM CargoCategory
            WHERE Id = NEW.ParentCategoryId
            AND ParentCategoryId IS NULL
        ) THEN

            SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT =
                'Оберіть батьківську категорію';

        END IF;

    END IF;

END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_0900_ai_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `trg_cargocategory_update` BEFORE UPDATE ON `cargocategory` FOR EACH ROW BEGIN

    IF NEW.ParentCategoryId IS NOT NULL THEN

        IF NEW.ParentCategoryId = OLD.Id THEN

            SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT =
                'Категорія не може бути батьківською для себе';

        END IF;

        IF NOT EXISTS (
            SELECT 1
            FROM CargoCategory
            WHERE Id = NEW.ParentCategoryId
            AND ParentCategoryId IS NULL
        ) THEN

            SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT =
                'Батьківською може бути лише основна категорія';

        END IF;

        IF EXISTS (
            SELECT 1
            FROM CargoCategory
            WHERE ParentCategoryId = OLD.Id
        ) THEN

            SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT =
                'Категорія вже містить підкатегорії';

        END IF;

    END IF;

END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;

--
-- Table structure for table `cargocategoryassignment`
--

DROP TABLE IF EXISTS `cargocategoryassignment`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `cargocategoryassignment` (
  `CargoId` int NOT NULL,
  `CategoryId` int NOT NULL,
  PRIMARY KEY (`CargoId`,`CategoryId`),
  KEY `CategoryId` (`CategoryId`),
  CONSTRAINT `cargocategoryassignment_ibfk_1` FOREIGN KEY (`CargoId`) REFERENCES `cargo` (`Id`),
  CONSTRAINT `cargocategoryassignment_ibfk_2` FOREIGN KEY (`CategoryId`) REFERENCES `cargocategory` (`Id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `crew`
--

DROP TABLE IF EXISTS `crew`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `crew` (
  `Id` int NOT NULL AUTO_INCREMENT,
  `Name` varchar(80) NOT NULL,
  PRIMARY KEY (`Id`),
  CONSTRAINT `crew_chk_1` CHECK ((char_length(trim(`Name`)) > 0))
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `crewmember`
--

DROP TABLE IF EXISTS `crewmember`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `crewmember` (
  `Id` int NOT NULL AUTO_INCREMENT,
  `CrewId` int DEFAULT NULL,
  `FullName` varchar(150) NOT NULL,
  `Position` varchar(80) NOT NULL,
  `Qualification` varchar(200) NOT NULL,
  `Phone` varchar(32) NOT NULL,
  PRIMARY KEY (`Id`),
  KEY `CrewId` (`CrewId`),
  CONSTRAINT `crewmember_ibfk_1` FOREIGN KEY (`CrewId`) REFERENCES `crew` (`Id`),
  CONSTRAINT `crewmember_chk_1` CHECK ((char_length(trim(`FullName`)) > 0)),
  CONSTRAINT `crewmember_chk_2` CHECK ((char_length(trim(`Position`)) > 0)),
  CONSTRAINT `crewmember_chk_3` CHECK ((char_length(trim(`Qualification`)) > 0)),
  CONSTRAINT `crewmember_chk_4` CHECK ((char_length(trim(`Phone`)) > 0))
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_0900_ai_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `trg_crewmember_insert` BEFORE INSERT ON `crewmember` FOR EACH ROW BEGIN

    CALL CheckCrewNotActive(NEW.CrewId);

END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_0900_ai_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `trg_crewmember_update` BEFORE UPDATE ON `crewmember` FOR EACH ROW BEGIN

    CALL CheckCrewNotActive(OLD.CrewId);

    IF NOT (NEW.CrewId <=> OLD.CrewId) THEN

        CALL CheckCrewNotActive(NEW.CrewId);

    END IF;

END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_0900_ai_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `trg_crewmember_delete` BEFORE DELETE ON `crewmember` FOR EACH ROW BEGIN

    CALL CheckCrewNotActive(OLD.CrewId);

END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;

--
-- Table structure for table `customer`
--

DROP TABLE IF EXISTS `customer`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `customer` (
  `Id` int NOT NULL AUTO_INCREMENT,
  `Name` varchar(200) NOT NULL,
  `Address` varchar(300) NOT NULL,
  `Phone` varchar(32) NOT NULL,
  `Email` varchar(254) NOT NULL,
  PRIMARY KEY (`Id`),
  KEY `ix_customer_name` (`Name`),
  CONSTRAINT `customer_chk_1` CHECK ((char_length(trim(`Name`)) > 0)),
  CONSTRAINT `customer_chk_2` CHECK ((char_length(trim(`Address`)) > 0)),
  CONSTRAINT `customer_chk_3` CHECK ((char_length(trim(`Phone`)) > 0)),
  CONSTRAINT `customer_chk_4` CHECK ((char_length(trim(`Email`)) > 0))
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `customersecure`
--

DROP TABLE IF EXISTS `customersecure`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `customersecure` (
  `CustomerId` int NOT NULL,
  `EncryptedNote` varbinary(1024) NOT NULL,
  `InitVector` binary(16) NOT NULL,
  `NoteMac` binary(32) DEFAULT NULL,
  PRIMARY KEY (`CustomerId`),
  CONSTRAINT `customersecure_ibfk_1` FOREIGN KEY (`CustomerId`) REFERENCES `customer` (`Id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `flight`
--

DROP TABLE IF EXISTS `flight`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `flight` (
  `Id` int NOT NULL AUTO_INCREMENT,
  `FlightNumber` varchar(20) NOT NULL,
  `AircraftId` int NOT NULL,
  `CrewId` int NOT NULL,
  `DepartureAirportId` int NOT NULL,
  `ArrivalAirportId` int NOT NULL,
  `ScheduledDeparture` datetime NOT NULL,
  `ScheduledArrival` datetime NOT NULL,
  `ActualDeparture` datetime DEFAULT NULL,
  `ActualArrival` datetime DEFAULT NULL,
  `DistanceKm` decimal(9,2) NOT NULL,
  `Status` enum('PLANNED','LOADING','IN_FLIGHT','UNLOADING','COMPLETED','CANCELLED') NOT NULL DEFAULT 'PLANNED',
  `TotalWeightTonnes` decimal(8,3) NOT NULL DEFAULT '0.000',
  `TotalVolumeM3` decimal(10,3) NOT NULL DEFAULT '0.000',
  PRIMARY KEY (`Id`),
  UNIQUE KEY `FlightNumber` (`FlightNumber`,`ScheduledDeparture`),
  KEY `DepartureAirportId` (`DepartureAirportId`),
  KEY `ArrivalAirportId` (`ArrivalAirportId`),
  KEY `ix_flight_aircraft` (`AircraftId`,`ScheduledDeparture`,`ScheduledArrival`),
  KEY `ix_flight_crew` (`CrewId`,`ScheduledDeparture`,`ScheduledArrival`),
  KEY `ix_flight_schedule` (`ScheduledDeparture`,`ScheduledArrival`),
  CONSTRAINT `flight_ibfk_1` FOREIGN KEY (`AircraftId`) REFERENCES `aircraft` (`Id`),
  CONSTRAINT `flight_ibfk_2` FOREIGN KEY (`CrewId`) REFERENCES `crew` (`Id`),
  CONSTRAINT `flight_ibfk_3` FOREIGN KEY (`DepartureAirportId`) REFERENCES `airport` (`Id`),
  CONSTRAINT `flight_ibfk_4` FOREIGN KEY (`ArrivalAirportId`) REFERENCES `airport` (`Id`),
  CONSTRAINT `flight_chk_1` CHECK ((`DepartureAirportId` <> `ArrivalAirportId`)),
  CONSTRAINT `flight_chk_2` CHECK ((`DistanceKm` > 0)),
  CONSTRAINT `flight_chk_3` CHECK ((`ScheduledArrival` > `ScheduledDeparture`)),
  CONSTRAINT `flight_chk_4` CHECK (((`ActualArrival` is null) or ((`ActualDeparture` is not null) and (`ActualArrival` > `ActualDeparture`)))),
  CONSTRAINT `flight_chk_5` CHECK (((`Status` not in (_utf8mb4'IN_FLIGHT',_utf8mb4'UNLOADING',_utf8mb4'COMPLETED')) or (`ActualDeparture` is not null))),
  CONSTRAINT `flight_chk_6` CHECK (((`Status` not in (_utf8mb4'UNLOADING',_utf8mb4'COMPLETED')) or (`ActualArrival` is not null))),
  CONSTRAINT `flight_chk_7` CHECK ((char_length(trim(`FlightNumber`)) > 0)),
  CONSTRAINT `flight_chk_8` CHECK (((`TotalWeightTonnes` >= 0) and (`TotalVolumeM3` >= 0)))
) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_0900_ai_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `trg_flight_crew_insert` BEFORE INSERT ON `flight` FOR EACH ROW BEGIN

    IF NEW.Status IN (
        'PLANNED',
        'LOADING',
        'IN_FLIGHT',
        'UNLOADING'
    ) THEN

        CALL CheckCrewReady(NEW.CrewId);

    END IF;

END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_0900_ai_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `trg_flight_crew_update` BEFORE UPDATE ON `flight` FOR EACH ROW BEGIN

    IF (
        NEW.CrewId <> OLD.CrewId
        AND NEW.Status IN (
            'PLANNED',
            'LOADING',
            'IN_FLIGHT',
            'UNLOADING'
        )
    ) OR (
        NEW.Status <> OLD.Status
        AND NEW.Status IN (
            'LOADING',
            'IN_FLIGHT'
        )
    ) THEN

        CALL CheckCrewReady(NEW.CrewId);

    END IF;

END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_0900_ai_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `trg_flight_location_check` BEFORE UPDATE ON `flight` FOR EACH ROW BEGIN

    DECLARE v_AirportId INT DEFAULT NULL;
    DECLARE v_BaseAirportId INT DEFAULT NULL;

    IF NEW.Status <> OLD.Status
       AND NEW.Status IN ('LOADING', 'IN_FLIGHT')
    THEN

        SELECT BaseAirportId
        INTO v_BaseAirportId
        FROM Aircraft
        WHERE Id = NEW.AircraftId;

        SET v_AirportId = (
            SELECT ArrivalAirportId
            FROM Flight
            WHERE AircraftId = NEW.AircraftId
            AND Id <> OLD.Id
            AND ActualArrival IS NOT NULL
            AND Status IN (
                'UNLOADING',
                'COMPLETED'
            )
            ORDER BY ActualArrival DESC, Id DESC
            LIMIT 1
        );

        IF v_AirportId IS NULL THEN

            SET v_AirportId = v_BaseAirportId;

        END IF;

        IF v_AirportId IS NULL
           OR v_AirportId <> NEW.DepartureAirportId
        THEN

            SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT =
                'Літак не перебуває в аеропорту відправлення';

        END IF;

    END IF;

END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_0900_ai_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `trg_multileg_flight_guard` BEFORE UPDATE ON `flight` FOR EACH ROW BEGIN

    -- Запрет редактирования рейса,
    -- являющегося частью многоэтапного маршрута

    IF NEW.FlightNumber <> OLD.FlightNumber
       OR NEW.AircraftId <> OLD.AircraftId
       OR NEW.CrewId <> OLD.CrewId
       OR NEW.DepartureAirportId <> OLD.DepartureAirportId
       OR NEW.ArrivalAirportId <> OLD.ArrivalAirportId
       OR NEW.ScheduledDeparture <> OLD.ScheduledDeparture
       OR NEW.ScheduledArrival <> OLD.ScheduledArrival
       OR NEW.DistanceKm <> OLD.DistanceKm
    THEN

        IF EXISTS (
            SELECT 1
            FROM FlightCargo fc

            JOIN FlightCargo other
                ON other.CargoId = fc.CargoId
                AND other.FlightId <> fc.FlightId

            WHERE fc.FlightId = OLD.Id
        ) THEN

            SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT =
                'Рейс є частиною багатоетапного маршруту вантажу';

        END IF;

    END IF;


    -- Запрет отмены рейса до удаления маршрута

    IF NEW.Status <> OLD.Status
       AND NEW.Status = 'CANCELLED'
    THEN

        IF EXISTS (
            SELECT 1
            FROM FlightCargo fc

            JOIN FlightCargo other
                ON other.CargoId = fc.CargoId
                AND other.FlightId <> fc.FlightId

            WHERE fc.FlightId = OLD.Id
        ) THEN

            SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT =
                'Спочатку видаліть багатоетапний маршрут вантажу';

        END IF;

    END IF;


    -- Проверка предыдущих этапов

    IF NEW.Status <> OLD.Status
       AND NEW.Status IN ('LOADING', 'IN_FLIGHT')
    THEN

        IF EXISTS (
            SELECT 1
            FROM FlightCargo currentLeg

            JOIN FlightCargo previousLeg
                ON previousLeg.CargoId = currentLeg.CargoId
                AND previousLeg.LegOrder < currentLeg.LegOrder

            JOIN Flight previousFlight
                ON previousFlight.Id = previousLeg.FlightId

            WHERE currentLeg.FlightId = OLD.Id
            AND previousFlight.Status <> 'COMPLETED'
        ) THEN

            SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT =
                'Попередній етап перевезення вантажу ще не завершено';

        END IF;


        -- Проверка готовности груза

        IF EXISTS (
            SELECT 1
            FROM FlightCargo fc

            JOIN Cargo c
                ON c.Id = fc.CargoId

            JOIN TransportRequest r
                ON r.Id = c.RequestId

            WHERE fc.FlightId = OLD.Id

            AND EXISTS (
                SELECT 1
                FROM FlightCargo other
                WHERE other.CargoId = fc.CargoId
                AND other.FlightId <> fc.FlightId
            )

            AND (
                c.Status <> 'WAITING_LOADING'
                OR r.Status NOT IN ('CONFIRMED', 'IN_PROGRESS')
            )
        ) THEN

            SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT =
                'Вантаж не готовий до наступного етапу перевезення';

        END IF;

    END IF;


    -- Проверка перед разгрузкой

    IF NEW.Status <> OLD.Status
       AND NEW.Status IN ('UNLOADING', 'COMPLETED')
    THEN

        IF EXISTS (
            SELECT 1
            FROM FlightCargo fc

            JOIN Cargo c
                ON c.Id = fc.CargoId

            WHERE fc.FlightId = OLD.Id

            AND EXISTS (
                SELECT 1
                FROM FlightCargo other
                WHERE other.CargoId = fc.CargoId
                AND other.FlightId <> fc.FlightId
            )

            AND (
                (NEW.Status = 'UNLOADING'
                    AND c.Status <> 'IN_FLIGHT')

                OR

                (NEW.Status = 'COMPLETED'
                    AND c.Status <> 'WAITING_UNLOADING')
            )
        ) THEN

            SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT =
                'Некоректний стан вантажу для завершення етапу';

        END IF;

    END IF;

END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_0900_ai_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `trg_flight_status_log` AFTER UPDATE ON `flight` FOR EACH ROW BEGIN
    IF OLD.Status <> NEW.Status THEN
        INSERT INTO FlightLog (FlightId, OldStatus, NewStatus, ChangedAt, ChangedBy)
        VALUES (NEW.Id, OLD.Status, NEW.Status, UTC_TIMESTAMP(), USER());
    END IF;
END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_0900_ai_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `trg_multileg_cargo_status` AFTER UPDATE ON `flight` FOR EACH ROW BEGIN

    IF NEW.Status <> OLD.Status THEN

        -- Отправление рейса

        IF NEW.Status = 'IN_FLIGHT' THEN

            UPDATE Cargo c

            JOIN FlightCargo fc
                ON fc.CargoId = c.Id

            SET c.Status = 'IN_FLIGHT'

            WHERE fc.FlightId = NEW.Id

            AND c.Status = 'WAITING_LOADING'

            AND EXISTS (
                SELECT 1
                FROM FlightCargo other
                WHERE other.CargoId = fc.CargoId
                AND other.FlightId <> fc.FlightId
            );


            -- Обновление статуса заявки

            UPDATE TransportRequest r

            JOIN Cargo c
                ON c.RequestId = r.Id

            JOIN FlightCargo fc
                ON fc.CargoId = c.Id

            SET r.Status = 'IN_PROGRESS'

            WHERE fc.FlightId = NEW.Id
            AND c.Status = 'IN_FLIGHT'
            AND r.Status = 'CONFIRMED'

            AND EXISTS (
                SELECT 1
                FROM FlightCargo other
                WHERE other.CargoId = fc.CargoId
                AND other.FlightId <> fc.FlightId
            );

        END IF;


        -- Прибытие рейса

        IF NEW.Status = 'UNLOADING' THEN

            UPDATE Cargo c

            JOIN FlightCargo fc
                ON fc.CargoId = c.Id

            SET c.Status = 'WAITING_UNLOADING'

            WHERE fc.FlightId = NEW.Id
            AND c.Status = 'IN_FLIGHT'

            AND EXISTS (
                SELECT 1
                FROM FlightCargo other
                WHERE other.CargoId = fc.CargoId
                AND other.FlightId <> fc.FlightId
            );

        END IF;


        -- Завершение этапа перевозки

        IF NEW.Status = 'COMPLETED' THEN

            UPDATE Cargo c

            JOIN FlightCargo fc
                ON fc.CargoId = c.Id

            SET c.Status = CASE

                WHEN EXISTS (
                    SELECT 1
                    FROM FlightCargo nextLeg
                    WHERE nextLeg.CargoId = fc.CargoId
                    AND nextLeg.LegOrder > fc.LegOrder
                )

                THEN 'WAITING_LOADING'

                ELSE 'WAITING_CUSTOMER'

            END

            WHERE fc.FlightId = NEW.Id
            AND c.Status = 'WAITING_UNLOADING'

            AND EXISTS (
                SELECT 1
                FROM FlightCargo other
                WHERE other.CargoId = fc.CargoId
                AND other.FlightId <> fc.FlightId
            );

        END IF;

    END IF;

END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;

--
-- Table structure for table `flightcargo`
--

DROP TABLE IF EXISTS `flightcargo`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `flightcargo` (
  `FlightId` int NOT NULL,
  `CargoId` int NOT NULL,
  `LegOrder` int NOT NULL,
  PRIMARY KEY (`FlightId`,`CargoId`),
  UNIQUE KEY `CargoId` (`CargoId`,`LegOrder`),
  CONSTRAINT `flightcargo_ibfk_1` FOREIGN KEY (`FlightId`) REFERENCES `flight` (`Id`),
  CONSTRAINT `flightcargo_ibfk_2` FOREIGN KEY (`CargoId`) REFERENCES `cargo` (`Id`),
  CONSTRAINT `flightcargo_chk_1` CHECK ((`LegOrder` > 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_0900_ai_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `FlightCargo_AI` AFTER INSERT ON `flightcargo` FOR EACH ROW BEGIN
    DECLARE w DECIMAL(8,3);
    DECLARE v DECIMAL(10,3);
    SELECT WeightTonnes, VolumeM3 INTO w, v
    FROM Cargo WHERE Id = NEW.CargoId;

    UPDATE Flight
    SET TotalWeightTonnes = TotalWeightTonnes + w,
        TotalVolumeM3 = TotalVolumeM3 + v
    WHERE Id = NEW.FlightId;
END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_0900_ai_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `FlightCargo_AU` AFTER UPDATE ON `flightcargo` FOR EACH ROW BEGIN
    DECLARE oldW DECIMAL(8,3);
    DECLARE oldV DECIMAL(10,3);
    DECLARE newW DECIMAL(8,3);
    DECLARE newV DECIMAL(10,3);

    SELECT WeightTonnes, VolumeM3 INTO oldW, oldV
    FROM Cargo WHERE Id = OLD.CargoId;
    SELECT WeightTonnes, VolumeM3 INTO newW, newV
    FROM Cargo WHERE Id = NEW.CargoId;

    UPDATE Flight
    SET TotalWeightTonnes = TotalWeightTonnes - oldW,
        TotalVolumeM3 = TotalVolumeM3 - oldV
    WHERE Id = OLD.FlightId;

    UPDATE Flight
    SET TotalWeightTonnes = TotalWeightTonnes + newW,
        TotalVolumeM3 = TotalVolumeM3 + newV
    WHERE Id = NEW.FlightId;
END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_0900_ai_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `FlightCargo_AD` AFTER DELETE ON `flightcargo` FOR EACH ROW BEGIN
    DECLARE w DECIMAL(8,3);
    DECLARE v DECIMAL(10,3);
    SELECT WeightTonnes, VolumeM3 INTO w, v
    FROM Cargo WHERE Id = OLD.CargoId;

    UPDATE Flight
    SET TotalWeightTonnes = TotalWeightTonnes - w,
        TotalVolumeM3 = TotalVolumeM3 - v
    WHERE Id = OLD.FlightId;
END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;

--
-- Temporary view structure for view `flightdetailsview`
--

DROP TABLE IF EXISTS `flightdetailsview`;
/*!50001 DROP VIEW IF EXISTS `flightdetailsview`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `flightdetailsview` AS SELECT 
 1 AS `FlightId`,
 1 AS `FlightNumber`,
 1 AS `RegistrationNumber`,
 1 AS `CrewName`,
 1 AS `Departure`,
 1 AS `DepartureIata`,
 1 AS `DepartureCity`,
 1 AS `Arrival`,
 1 AS `ArrivalIata`,
 1 AS `ArrivalCity`,
 1 AS `ScheduledDeparture`,
 1 AS `ScheduledArrival`,
 1 AS `Status`,
 1 AS `TotalWeightTonnes`,
 1 AS `TotalVolumeM3`*/;
SET character_set_client = @saved_cs_client;

--
-- Table structure for table `flightlog`
--

DROP TABLE IF EXISTS `flightlog`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `flightlog` (
  `Id` int NOT NULL AUTO_INCREMENT,
  `FlightId` int NOT NULL,
  `OldStatus` enum('PLANNED','LOADING','IN_FLIGHT','UNLOADING','COMPLETED','CANCELLED') NOT NULL,
  `NewStatus` enum('PLANNED','LOADING','IN_FLIGHT','UNLOADING','COMPLETED','CANCELLED') NOT NULL,
  `ChangedAt` datetime NOT NULL,
  `ChangedBy` varchar(288) NOT NULL,
  PRIMARY KEY (`Id`),
  KEY `ix_flightlog_time` (`FlightId`,`ChangedAt`),
  CONSTRAINT `flightlog_ibfk_1` FOREIGN KEY (`FlightId`) REFERENCES `flight` (`Id`)
) ENGINE=InnoDB AUTO_INCREMENT=20 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `transportrequest`
--

DROP TABLE IF EXISTS `transportrequest`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `transportrequest` (
  `Id` int NOT NULL AUTO_INCREMENT,
  `RequestNumber` varchar(30) NOT NULL,
  `CustomerId` int NOT NULL,
  `CreatedAt` datetime NOT NULL,
  `Status` enum('NEW','CONFIRMED','IN_PROGRESS','COMPLETED','CANCELLED') NOT NULL DEFAULT 'NEW',
  `Notes` varchar(1000) DEFAULT NULL,
  PRIMARY KEY (`Id`),
  UNIQUE KEY `RequestNumber` (`RequestNumber`),
  KEY `CustomerId` (`CustomerId`),
  KEY `ix_request_status` (`Status`,`CreatedAt`),
  CONSTRAINT `transportrequest_ibfk_1` FOREIGN KEY (`CustomerId`) REFERENCES `customer` (`Id`),
  CONSTRAINT `transportrequest_chk_1` CHECK ((char_length(trim(`RequestNumber`)) > 0))
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping events for database 'aircarrier_refactored'
--

--
-- Dumping routines for database 'aircarrier_refactored'
--
/*!50003 DROP FUNCTION IF EXISTS `GetAirportDistance` */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_0900_ai_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION' */ ;
DELIMITER ;;
CREATE DEFINER=`root`@`localhost` FUNCTION `GetAirportDistance`(
    p_DepartureId INT,
    p_ArrivalId INT
) RETURNS decimal(9,2)
    READS SQL DATA
    SQL SECURITY INVOKER
BEGIN

    RETURN (
        SELECT ROUND(
            2 * 6371.0088 * ASIN(
                SQRT(
                    LEAST(1, GREATEST(0,

                        POW(
                            SIN(
                                RADIANS(
                                    arr.Latitude - dep.Latitude
                                ) / 2
                            ), 2
                        )

                        +

                        COS(RADIANS(dep.Latitude))
                        * COS(RADIANS(arr.Latitude))

                        * POW(
                            SIN(
                                RADIANS(
                                    arr.Longitude - dep.Longitude
                                ) / 2
                            ), 2
                        )

                    ))
                )
            ), 2
        )

        FROM Airport dep

        JOIN Airport arr
            ON arr.Id = p_ArrivalId

        WHERE dep.Id = p_DepartureId
        AND dep.Id <> arr.Id

        AND dep.Latitude IS NOT NULL
        AND dep.Longitude IS NOT NULL

        AND arr.Latitude IS NOT NULL
        AND arr.Longitude IS NOT NULL
    );

END ;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 DROP FUNCTION IF EXISTS `GetFlightCost` */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_0900_ai_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION' */ ;
DELIMITER ;;
CREATE DEFINER=`root`@`localhost` FUNCTION `GetFlightCost`(p_FlightId INT) RETURNS decimal(30,2)
    READS SQL DATA
BEGIN
    RETURN (
        SELECT ROUND(f.TotalWeightTonnes * f.DistanceKm * a.CostPerTonneKm, 2)
        FROM Flight f
        JOIN Aircraft a ON a.Id = f.AircraftId
        WHERE f.Id = p_FlightId
    );
END ;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 DROP PROCEDURE IF EXISTS `CheckCrewNotActive` */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_0900_ai_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION' */ ;
DELIMITER ;;
CREATE DEFINER=`root`@`localhost` PROCEDURE `CheckCrewNotActive`(
    IN p_CrewId INT
)
BEGIN

    DECLARE v_CrewId INT DEFAULT NULL;

    IF p_CrewId IS NOT NULL THEN

        SELECT Id
        INTO v_CrewId
        FROM Crew
        WHERE Id = p_CrewId
        FOR UPDATE;

        IF v_CrewId IS NULL THEN

            SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT =
                'Екіпаж не знайдено';

        END IF;

        IF EXISTS (
            SELECT 1
            FROM Flight
            WHERE CrewId = p_CrewId
            AND Status IN (
                'LOADING',
                'IN_FLIGHT',
                'UNLOADING'
            )
        ) THEN

            SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT =
                'Неможливо змінити склад зайнятого екіпажу';

        END IF;

    END IF;

END ;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 DROP PROCEDURE IF EXISTS `CheckCrewReady` */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_0900_ai_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION' */ ;
DELIMITER ;;
CREATE DEFINER=`root`@`localhost` PROCEDURE `CheckCrewReady`(
    IN p_CrewId INT
)
BEGIN

    DECLARE v_CrewId INT DEFAULT NULL;
    DECLARE v_MemberCount INT DEFAULT 0;

    SELECT Id
    INTO v_CrewId
    FROM Crew
    WHERE Id = p_CrewId
    FOR UPDATE;

    IF v_CrewId IS NULL THEN

        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT =
            'Екіпаж не знайдено';

    END IF;

    SELECT COUNT(*)
    INTO v_MemberCount
    FROM CrewMember
    WHERE CrewId = p_CrewId;

    IF v_MemberCount < 2 THEN

        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT =
            'Екіпаж повинен містити щонайменше двох співробітників';

    END IF;

END ;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 DROP PROCEDURE IF EXISTS `DecryptCustomerNote` */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_0900_ai_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION' */ ;
DELIMITER ;;
CREATE DEFINER=`root`@`localhost` PROCEDURE `DecryptCustomerNote`(
    IN p_CustomerId INT,
    IN p_Key VARBINARY(32)
)
    SQL SECURITY INVOKER
BEGIN
    SET SESSION block_encryption_mode = 'aes-256-cbc';

    SELECT CustomerId,
           CONVERT(
               AES_DECRYPT(
                   EncryptedNote, p_Key, InitVector
               ) USING utf8mb4
           ) AS DecryptedNote
    FROM CustomerSecure
    WHERE CustomerId = p_CustomerId;
END ;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 DROP PROCEDURE IF EXISTS `EncryptCustomerNote` */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_0900_ai_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION' */ ;
DELIMITER ;;
CREATE DEFINER=`root`@`localhost` PROCEDURE `EncryptCustomerNote`(
    IN p_CustomerId INT,
    IN p_Note VARCHAR(200),
    IN p_Key VARBINARY(32)
)
    SQL SECURITY INVOKER
BEGIN
    DECLARE v_iv BINARY(16);
    DECLARE v_cipher VARBINARY(1024);

    SET SESSION block_encryption_mode = 'aes-256-cbc';

    SET v_iv = RANDOM_BYTES(16);
    SET v_cipher = AES_ENCRYPT(p_Note, p_Key, v_iv);

    INSERT INTO CustomerSecure (
        CustomerId, EncryptedNote, InitVector
    )
    VALUES (
        p_CustomerId, v_cipher, v_iv
    )
    ON DUPLICATE KEY UPDATE
        EncryptedNote = v_cipher,
        InitVector = v_iv;
END ;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 DROP PROCEDURE IF EXISTS `GetFlightDetails` */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_0900_ai_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION' */ ;
DELIMITER ;;
CREATE DEFINER=`root`@`localhost` PROCEDURE `GetFlightDetails`(IN p_FlightId INT)
BEGIN
    SELECT * FROM FlightDetailsView
    WHERE FlightId = p_FlightId;
END ;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 DROP PROCEDURE IF EXISTS `GetFlightStatusHistory` */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_0900_ai_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION' */ ;
DELIMITER ;;
CREATE DEFINER=`root`@`localhost` PROCEDURE `GetFlightStatusHistory`(IN p_FlightId INT)
BEGIN
    SELECT * FROM FlightLog
    WHERE FlightId = p_FlightId
    ORDER BY ChangedAt, Id;
END ;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 DROP PROCEDURE IF EXISTS `GetRequestFormOptions` */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_0900_ai_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION' */ ;
DELIMITER ;;
CREATE DEFINER=`root`@`localhost` PROCEDURE `GetRequestFormOptions`()
    READS SQL DATA
BEGIN

    SELECT Id, Name
    FROM Customer
    ORDER BY Name;

    SELECT Id, Name, IataCode, IcaoCode, City, Country
    FROM Airport
    ORDER BY City, Name;

    SELECT Id, Name, ParentCategoryId
    FROM CargoCategory
    ORDER BY Name;

END ;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;

--
-- Current Database: `aircarrier_refactored`
--

USE `aircarrier_refactored`;

--
-- Final view structure for view `flightdetailsview`
--

/*!50001 DROP VIEW IF EXISTS `flightdetailsview`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_0900_ai_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY DEFINER */
/*!50001 VIEW `flightdetailsview` AS select `f`.`Id` AS `FlightId`,`f`.`FlightNumber` AS `FlightNumber`,`a`.`RegistrationNumber` AS `RegistrationNumber`,`cr`.`Name` AS `CrewName`,`dep`.`IcaoCode` AS `Departure`,`dep`.`IataCode` AS `DepartureIata`,`dep`.`City` AS `DepartureCity`,`arr`.`IcaoCode` AS `Arrival`,`arr`.`IataCode` AS `ArrivalIata`,`arr`.`City` AS `ArrivalCity`,`f`.`ScheduledDeparture` AS `ScheduledDeparture`,`f`.`ScheduledArrival` AS `ScheduledArrival`,`f`.`Status` AS `Status`,`f`.`TotalWeightTonnes` AS `TotalWeightTonnes`,`f`.`TotalVolumeM3` AS `TotalVolumeM3` from ((((`flight` `f` join `aircraft` `a` on((`a`.`Id` = `f`.`AircraftId`))) join `crew` `cr` on((`cr`.`Id` = `f`.`CrewId`))) join `airport` `dep` on((`dep`.`Id` = `f`.`DepartureAirportId`))) join `airport` `arr` on((`arr`.`Id` = `f`.`ArrivalAirportId`))) */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-23  0:24:09
