//IE11 FIX
if (!String.prototype.startsWith) {
    String.prototype.startsWith = function (searchString, position) {
        position = position || 0;
        return this.indexOf(searchString, position) === position;
    };
}
//IE11 FIX
if (!String.prototype.padStart) {
    String.prototype.padStart = function padStart(targetLength, padString) {
        targetLength = targetLength >> 0;
        padString = String((typeof padString !== 'undefined' ? padString : ' '));
        if (this.length > targetLength) {
            return String(this);
        }
        else {
            targetLength = targetLength - this.length;
            if (targetLength > padString.length) {
                padString += padString.repeat(targetLength / padString.length);
            }
            return padString.slice(0, targetLength) + String(this);
        }
    };
}

function MomentFromString(value) {
    var yyyy = value.substring(0, 4);
    var MM = value.substring(5, 7);
    var dd = value.substring(8, 10);
    var hh = value.substring(11, 13);
    var mm = value.substring(14, 16);

    var date = new Date(yyyy, MM - 1, dd, hh, mm);

    return moment(date);
}

var currentPeriodType = 'monthly';
var lastUsedStartDate = moment();
var lastUsedEndDate = moment();

$(function () {
    // Start with values from controller.
    $('#DateFromDisplay').val($('#DateFromHidden').val());
    $('#DateToDisplay').val($('#DateToHidden').val());

    lastUsedStartDate = MomentFromString($('#DateFromHidden').val());
    lastUsedEndDate = MomentFromString($('#DateToHidden').val());

    var userLocale = 'en';
    var userLang = navigator.language || navigator.userLanguage;

    if (userLang.startsWith('el')) {
        userLocale = 'el';
    }

    if (userLang.startsWith('ru')) {
        userLocale = 'ru';
    }

    $('.datetimepicker').datetimepicker({
        //format: 'YYYY-MM-DD HH:mm'
        locale: userLocale
    }).on("change.datetimepicker", function (e) {
        // Update hidden inputs.
        if (e.currentTarget.id == "datetimepickerFrom") {
            $('#DateFromHidden').val(e.date.format("YYYY-MM-DD HH:mm"));
        }
        if (e.currentTarget.id == "datetimepickerTo") {
            $('#DateToHidden').val(e.date.format("YYYY-MM-DD HH:mm"));
        }
    });

    $('#DateFromDisplay').attr("disabled", true);
    $('#DateToDisplay').attr("disabled", true);

    if (typeof filterPeriodType !== 'undefined' && filterPeriodType != '') {
        currentPeriodType = filterPeriodType;
    }

    $('#option_' + currentPeriodType).addClass("checked");
    $('#option_' + currentPeriodType).parent().addClass("active");

    ChangePeriodType();
});

$('#PreviousPeriodButton').click(function () {
    switch (currentPeriodType) {
        case 'daily':
            lastUsedStartDate.add(-1, 'd');
            lastUsedEndDate.add(-1, 'd');

            break;

        case 'weekly':
            lastUsedStartDate.add(-7, 'd');
            lastUsedEndDate.add(-7, 'd');

            break;

        case 'monthly':
            lastUsedStartDate.add(-1, 'M');
            lastUsedEndDate.add(-1, 'M');

            break;

        case 'yearly':
            lastUsedStartDate.add(-1, 'y');
            lastUsedEndDate.add(-1, 'y');

            break;
    }

    $('#datetimepickerFrom').datetimepicker('date', lastUsedStartDate);
    $('#datetimepickerFrom').datetimepicker('viewDate', lastUsedStartDate);
    $('#datetimepickerTo').datetimepicker('date', lastUsedEndDate);
    $('#datetimepickerTo').datetimepicker('viewDate', lastUsedEndDate);
});

$('#NextPeriodButton').click(function () {
    switch (currentPeriodType) {
        case 'daily':
            lastUsedStartDate.add(1, 'd');
            lastUsedEndDate.add(1, 'd');

            break;

        case 'weekly':
            lastUsedStartDate.add(7, 'd');
            lastUsedEndDate.add(7, 'd');

            break;

        case 'monthly':
            lastUsedStartDate.add(1, 'M');
            lastUsedEndDate.add(1, 'M');

            break;

        case 'yearly':
            lastUsedStartDate.add(1, 'y');
            lastUsedEndDate.add(1, 'y');

            break;
    }

    $('#datetimepickerFrom').datetimepicker('date', lastUsedStartDate);
    $('#datetimepickerFrom').datetimepicker('viewDate', lastUsedStartDate);
    $('#datetimepickerTo').datetimepicker('date', lastUsedEndDate);
    $('#datetimepickerTo').datetimepicker('viewDate', lastUsedEndDate);
});

$('input[type=radio]').change(function () {
    switch (this.id) {

        case 'option_daily':
            if (this.checked) {
                currentPeriodType = 'daily';
            }
            break;

        case 'option_weekly':
            if (this.checked) {
                currentPeriodType = 'weekly';
            }
            break;

        case 'option_monthly':
            if (this.checked) {
                currentPeriodType = 'monthly';
            }
            break;

        case 'option_yearly':
            if (this.checked) {
                currentPeriodType = 'yearly';
            }
            break;

    }

    if (this.id == 'option_custom' && this.checked) {
        currentPeriodType = 'custom';
    }

    ChangePeriodType();
});

function ChangePeriodType() {
    var businessStartWeekDay = "01";
    var businessDayStart = "00:00";

    if (typeof filterBusinessStartWeekDay !== 'undefined' && filterBusinessStartWeekDay != '') {
        businessStartWeekDay = filterBusinessStartWeekDay;
    }

    if (typeof filterBusinessDayStart !== 'undefined' && filterBusinessDayStart != '') {
        businessDayStart = filterBusinessDayStart;
    }


    // Get current DateTime
    var today = new Date();
    var dd = String(today.getDate()).padStart(2, '0');
    var MM = String(today.getMonth() + 1).padStart(2, '0'); // January is 0
    var yyyy = today.getFullYear();

    switch (currentPeriodType) {

        case 'daily':
            var newStartDate = yyyy + '-' + MM + '-' + dd + ' ' + businessDayStart;
            lastUsedStartDate = new MomentFromString(newStartDate);
            lastUsedEndDate = moment(lastUsedStartDate);
            lastUsedEndDate.add(1, 'd');

            break;

        case 'weekly':
            var newStartDate = yyyy + '-' + MM + '-' + businessStartWeekDay + ' ' + businessDayStart;
            lastUsedStartDate = new MomentFromString(newStartDate);

            var tmpStartDate = yyyy + '-' + MM + '-' + dd;

            if (MM == '01') {
                if (lastUsedStartDate.isAfter(tmpStartDate)) {
                    newStartDate = (yyyy - 1) + '-12-' + businessStartWeekDay + ' ' + businessDayStart;
                    lastUsedStartDate = new MomentFromString(newStartDate);
                }
            } else {
                if (lastUsedStartDate.isAfter(tmpStartDate)) {
                    MM = String(MM - 1).padStart(2, '0');
                    newStartDate = yyyy + '-' + MM + '-' + businessStartWeekDay + ' ' + businessDayStart;
                    lastUsedStartDate = new MomentFromString(newStartDate);
                }
            }

            lastUsedEndDate = moment(lastUsedStartDate);
            lastUsedEndDate.add(7, 'd');

            break;

        case 'monthly':
            var newStartDate = yyyy + '-' + MM + '-01 ' + businessDayStart;
            lastUsedStartDate = new MomentFromString(newStartDate);
            lastUsedEndDate = moment(lastUsedStartDate);
            lastUsedEndDate.add(1, 'M');

            break;

        case 'yearly':
            var newStartDate = yyyy + '-01-01 ' + businessDayStart;
            lastUsedStartDate = new MomentFromString(newStartDate);
            lastUsedEndDate = moment(lastUsedStartDate);
            lastUsedEndDate.add(1, 'y');

            break;

    }

    $('#datetimepickerFrom').datetimepicker('date', lastUsedStartDate);
    $('#datetimepickerFrom').datetimepicker('viewDate', lastUsedStartDate);
    $('#datetimepickerTo').datetimepicker('date', lastUsedEndDate);
    $('#datetimepickerTo').datetimepicker('viewDate', lastUsedEndDate);

    if (currentPeriodType == 'custom') {
        $('#DateFromDisplay').attr("disabled", false);
        $('#DateToDisplay').attr("disabled", false);

        $('#PreviousPeriodButton').attr("disabled", true);
        $('#NextPeriodButton').attr("disabled", true);
    } else {
        $('#DateFromDisplay').attr("disabled", true);
        $('#DateToDisplay').attr("disabled", true);

        $('#PreviousPeriodButton').attr("disabled", false);
        $('#NextPeriodButton').attr("disabled", false);
    }

}